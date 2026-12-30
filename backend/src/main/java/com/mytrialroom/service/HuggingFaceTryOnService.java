package com.mytrialroom.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mytrialroom.dto.TryOnRequest;
import com.mytrialroom.dto.TryOnResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;

@Service
public class HuggingFaceTryOnService {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(20))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    @Value("${hf.space.base-url:https://yisol-idm-vton.hf.space}")
    private String baseUrl;

    @Value("${hf.token:}")
    private String hfToken;

    @Value("${hf.denoise-steps:30}")
    private int denoiseSteps;

    @Value("${hf.seed:42}")
    private int seed;

    public boolean isTokenConfigured() {
        return hfToken != null && !hfToken.isBlank();
    }

    public TryOnResponse runTryOn(TryOnRequest request) throws Exception {
        if (request.getModelImage() == null || request.getModelImage().isBlank()) {
            throw new IllegalArgumentException("modelImage is required.");
        }
        if (request.getGarmentImage() == null || request.getGarmentImage().isBlank()) {
            throw new IllegalArgumentException("garmentImage is required.");
        }

        // 1. Load images (supports both base64 data URIs and http/https image URLs)
        DecodedImage modelImg = loadImage(request.getModelImage(), "model.png");
        DecodedImage garmentImg = loadImage(request.getGarmentImage(), "garment.png");

        UploadResult modelUpload = uploadToGradio(modelImg);
        String apiPrefix = modelUpload.apiPrefix;
        UploadResult garmentUpload = uploadToGradio(garmentImg);

        // 2. Build IDM-VTON /tryon payload
        String description = buildDescription(request);

        Map<String, Object> modelFile = fileData(modelUpload.serverPath);
        Map<String, Object> garmentFile = fileData(garmentUpload.serverPath);

        Map<String, Object> humanDict = new LinkedHashMap<>();
        humanDict.put("background", modelFile);
        humanDict.put("layers", Collections.emptyList());
        humanDict.put("composite", null);

        List<Object> data = Arrays.asList(
                humanDict,
                garmentFile,
                description,
                true,         // is_checked (auto-generated upper-body mask)
                true,         // is_checked_crop (auto-crop & resize to 3:4)
                denoiseSteps, // denoise_steps (20-40)
                seed          // seed
        );

        Map<String, Object> payload = Map.of("data", data);
        String jsonBody = objectMapper.writeValueAsString(payload);

        // 3. Submit job to /call/tryon and get event_id
        String callUrl = baseUrl + apiPrefix + "/call/tryon";
        HttpRequest.Builder callReqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(callUrl))
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(30))
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
        addAuthHeaderIfPresent(callReqBuilder);

        HttpResponse<String> callRes = httpClient.send(callReqBuilder.build(), HttpResponse.BodyHandlers.ofString());
        if (callRes.statusCode() == 404 && apiPrefix.isEmpty()) {
            apiPrefix = "/gradio_api";
            callUrl = baseUrl + apiPrefix + "/call/tryon";
            HttpRequest.Builder retryBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(callUrl))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(30))
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
            addAuthHeaderIfPresent(retryBuilder);
            callRes = httpClient.send(retryBuilder.build(), HttpResponse.BodyHandlers.ofString());
        }

        if (callRes.statusCode() < 200 || callRes.statusCode() >= 300) {
            throw new RuntimeException("Hugging Face Space /call/tryon failed (HTTP " + callRes.statusCode() + "): " + callRes.body());
        }

        String eventId = objectMapper.readTree(callRes.body()).path("event_id").asText(null);
        if (eventId == null || eventId.isBlank()) {
            throw new RuntimeException("Missing event_id from Hugging Face Space response: " + callRes.body());
        }

        // 4. Read SSE stream from /call/tryon/{event_id}
        String streamUrl = baseUrl + apiPrefix + "/call/tryon/" + eventId;
        HttpRequest.Builder streamReqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(streamUrl))
                .header("Accept", "text/event-stream")
                .timeout(Duration.ofMinutes(3))
                .GET();
        addAuthHeaderIfPresent(streamReqBuilder);

        HttpResponse<InputStream> streamRes = httpClient.send(streamReqBuilder.build(), HttpResponse.BodyHandlers.ofInputStream());
        if (streamRes.statusCode() < 200 || streamRes.statusCode() >= 300) {
            throw new RuntimeException("Hugging Face Space SSE stream failed (HTTP " + streamRes.statusCode() + ").");
        }

        String lastEvent = "";
        String completedDataJson = null;

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(streamRes.body(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.startsWith("event:")) {
                    lastEvent = line.substring(6).trim();
                } else if (line.startsWith("data:")) {
                    String dataLine = line.substring(5).trim();
                    if ("error".equalsIgnoreCase(lastEvent)) {
                        throw new RuntimeException("IDM-VTON Space error (possibly ZeroGPU quota or busy queue): " + dataLine);
                    }
                    if ("complete".equalsIgnoreCase(lastEvent)) {
                        completedDataJson = dataLine;
                        break;
                    }
                }
            }
        }

        if (completedDataJson == null) {
            throw new RuntimeException("Hugging Face Space stream ended before completing try-on.");
        }

        JsonNode resultArray = objectMapper.readTree(completedDataJson);
        if (!resultArray.isArray() || resultArray.isEmpty()) {
            throw new RuntimeException("IDM-VTON returned an empty result.");
        }

        JsonNode firstOutput = resultArray.get(0);
        String outputUrl = firstOutput.path("url").asText(null);
        if (outputUrl == null || outputUrl.isBlank()) {
            String path = firstOutput.path("path").asText(null);
            if (path != null && !path.isBlank()) {
                outputUrl = baseUrl + apiPrefix + "/file=" + path;
            }
        }

        if (outputUrl == null || outputUrl.isBlank()) {
            throw new RuntimeException("Could not find output image URL in response: " + firstOutput);
        }

        // 5. Fetch generated image and return as base64 data URI
        String dataUri = downloadAsDataUri(outputUrl);
        return TryOnResponse.success(eventId, dataUri);
    }

    private String buildDescription(TryOnRequest request) {
        String name = request.getGarmentName();
        if (name != null && !name.isBlank()) {
            String cleaned = name.replaceAll("\\.[^/.]+$", "").replaceAll("[-_]+", " ").trim();
            if (!cleaned.isBlank()) {
                return cleaned;
            }
        }
        String cat = request.getCategory() == null ? "" : request.getCategory().toLowerCase();
        if (cat.contains("bottom") || cat.contains("trouser")) {
            return "Slim fit trousers";
        }
        return "Stylish shirt";
    }

    private Map<String, Object> fileData(String serverPath) {
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("path", serverPath);
        meta.put("meta", Map.of("_type", "gradio.FileData"));
        return meta;
    }

    private UploadResult uploadToGradio(DecodedImage image) throws Exception {
        String[] prefixes = {"", "/gradio_api"};
        Exception lastErr = null;

        for (String prefix : prefixes) {
            String boundary = "----MyTrialRoomBoundary" + UUID.randomUUID();
            byte[] multipartBody = buildMultipartBody(boundary, image);

            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + prefix + "/upload"))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .timeout(Duration.ofSeconds(45))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(multipartBody));
            addAuthHeaderIfPresent(reqBuilder);

            HttpResponse<String> res = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() == 404) {
                continue;
            }
            if (res.statusCode() >= 200 && res.statusCode() < 300) {
                JsonNode arr = objectMapper.readTree(res.body());
                if (arr.isArray() && !arr.isEmpty()) {
                    return new UploadResult(prefix, arr.get(0).asText());
                }
            }
            lastErr = new RuntimeException("Upload to " + prefix + "/upload failed (HTTP " + res.statusCode() + "): " + res.body());
        }

        throw lastErr != null ? lastErr : new RuntimeException("Failed to upload image to Hugging Face Space.");
    }

    private byte[] buildMultipartBody(String boundary, DecodedImage image) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        String header = "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"files\"; filename=\"" + image.filename + "\"\r\n"
                + "Content-Type: " + image.mimeType + "\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));
        out.write(image.bytes);
        out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }

    private DecodedImage loadImage(String input, String fallbackFilename) throws Exception {
        String trimmed = input.trim();
        if (trimmed.startsWith("data:")) {
            return decodeDataUri(trimmed, fallbackFilename);
        }
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            HttpRequest downloadReq = HttpRequest.newBuilder()
                    .uri(URI.create(trimmed))
                    .header("User-Agent", "Mozilla/5.0")
                    .timeout(Duration.ofSeconds(30))
                    .GET()
                    .build();
            HttpResponse<byte[]> res = httpClient.send(downloadReq, HttpResponse.BodyHandlers.ofByteArray());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                throw new RuntimeException("Could not download garment image from URL (HTTP " + res.statusCode() + "). Try saving the image and uploading it with Photo.");
            }
            String contentType = res.headers().firstValue("Content-Type").orElse("image/jpeg");
            if (contentType.contains(";")) {
                contentType = contentType.split(";")[0].trim();
            }
            if (!contentType.startsWith("image/")) {
                throw new IllegalArgumentException("That URL returned " + contentType + " instead of an image. Use a direct image URL (.jpg/.png/.webp) or upload via Photo.");
            }
            String ext = contentType.contains("png") ? "png" : contentType.contains("webp") ? "webp" : "jpg";
            String filename = fallbackFilename.replaceAll("\\.[^/.]+$", "") + "." + ext;
            return new DecodedImage(res.body(), contentType, filename);
        }
        throw new IllegalArgumentException("Expected a base64 data URI or http/https image URL for " + fallbackFilename);
    }

    private DecodedImage decodeDataUri(String input, String fallbackFilename) {
        if (!input.startsWith("data:")) {
            throw new IllegalArgumentException("Expected a base64 data URI for " + fallbackFilename);
        }
        int commaIdx = input.indexOf(',');
        if (commaIdx < 0) {
            throw new IllegalArgumentException("Invalid data URI for " + fallbackFilename);
        }
        String meta = input.substring(5, commaIdx);
        String mimeType = "image/png";
        int semiIdx = meta.indexOf(';');
        if (semiIdx > 0) {
            mimeType = meta.substring(0, semiIdx);
        }
        String ext = mimeType.contains("jpeg") || mimeType.contains("jpg") ? "jpg"
                : mimeType.contains("webp") ? "webp" : "png";
        String filename = fallbackFilename.replaceAll("\\.[^/.]+$", "") + "." + ext;
        byte[] bytes = Base64.getDecoder().decode(input.substring(commaIdx + 1));
        return new DecodedImage(bytes, mimeType, filename);
    }

    private String downloadAsDataUri(String url) throws Exception {
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(45))
                .GET();
        addAuthHeaderIfPresent(reqBuilder);

        HttpResponse<byte[]> res = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofByteArray());
        if (res.statusCode() < 200 || res.statusCode() >= 300) {
            throw new RuntimeException("Failed to download generated image (HTTP " + res.statusCode() + ").");
        }
        String contentType = res.headers().firstValue("Content-Type").orElse("image/png");
        if (contentType.contains(";")) {
            contentType = contentType.split(";")[0].trim();
        }
        String base64 = Base64.getEncoder().encodeToString(res.body());
        return "data:" + contentType + ";base64," + base64;
    }

    private void addAuthHeaderIfPresent(HttpRequest.Builder builder) {
        if (isTokenConfigured()) {
            builder.header("Authorization", "Bearer " + hfToken);
        }
    }

    private record DecodedImage(byte[] bytes, String mimeType, String filename) {
    }

    private record UploadResult(String apiPrefix, String serverPath) {
    }
}
