package com.mytrialroom.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mytrialroom.dto.TryOnRequest;
import com.mytrialroom.dto.TryOnResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.List;

@Service
public class HuggingFaceTryOnService {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(20))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    @Value("${hf.space.base-url:https://yisol-idm-vton.hf.space}")
    private String baseUrl;

    @Value("${hf.segmentation.enabled:true}")
    private boolean segmentationEnabled;

    @Value("${hf.segmentation.base-url:https://tonyassi-clothing-segmentation.hf.space}")
    private String segmentationBaseUrl;

    @Value("${hf.token:}")
    private String hfToken;

    @Value("${hf.denoise-steps:22}")
    private int denoiseSteps;

    @Value("${hf.auto-crop:false}")
    private boolean autoCrop;

    @Value("${hf.seed:42}")
    private int seed;

    @Value("${hf.preserve-face.enabled:true}")
    private boolean preserveFaceEnabled;

    @Value("${hf.preserve-face.top-ratio:0.03}")
    private double preserveFaceTopRatio;

    @Value("${hf.preserve-face.bottom-ratio:0.175}")
    private double preserveFaceBottomRatio;

    @Value("${hf.preserve-face.center-x-ratio:0.50}")
    private double preserveFaceCenterXRatio;

    @Value("${hf.preserve-face.radius-x-ratio:0.13}")
    private double preserveFaceRadiusXRatio;

    @Value("${hf.preserve-face.feather-px:14}")
    private int preserveFaceFeatherPx;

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
        DecodedImage originalModelImg = loadImage(request.getModelImage(), "model.png");
        DecodedImage garmentImg = loadImage(request.getGarmentImage(), "garment.png");

        // 2. Automatically isolate ONLY the shirt or pant (removes any other model's face/body/background)
        if (segmentationEnabled) {
            garmentImg = extractGarmentOnly(garmentImg, request.getCategory());
        }

        // 3. Upload both images to the IDM-VTON Space
        UploadResult modelUpload = uploadToGradio(baseUrl, originalModelImg);
        String apiPrefix = modelUpload.apiPrefix;
        UploadResult garmentUpload = uploadToGradio(baseUrl, garmentImg);

        // 4. Build IDM-VTON /tryon payload with clean prompt & natural proportions (autoCrop=false)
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
                true,         // is_checked (auto-generated mask)
                autoCrop,     // false preserves your exact original framing & body proportions
                denoiseSteps, // lower steps reduce AI drift on natural body shape
                seed
        );

        String completedDataJson = callGradioEndpoint(baseUrl, apiPrefix, "tryon", data);
        String outputUrl = extractOutputUrl(baseUrl, apiPrefix, completedDataJson);

        // 5. Fetch generated image and optionally blend original face/beard back pixel-for-pixel
        byte[] generatedBytes = downloadBytes(outputUrl);
        String contentType = "image/png";

        if (preserveFaceEnabled) {
            generatedBytes = blendOriginalFace(originalModelImg.bytes, generatedBytes);
        }

        String dataUri = "data:" + contentType + ";base64," + Base64.getEncoder().encodeToString(generatedBytes);
        return TryOnResponse.success("idm-vton-" + System.currentTimeMillis(), dataUri);
    }

    /**
     * Composites only an elliptical face/head region (hair, glasses, face, beard)
     * from the original avatar photo back onto the generated image with a tight feathered
     * edge, stopping strictly ABOVE the shirt collar so the old collar never bleeds through.
     */
    private byte[] blendOriginalFace(byte[] originalBytes, byte[] generatedBytes) {
        try {
            BufferedImage orig = ImageIO.read(new ByteArrayInputStream(originalBytes));
            BufferedImage gen = ImageIO.read(new ByteArrayInputStream(generatedBytes));
            if (orig == null || gen == null) {
                return generatedBytes;
            }

            int w = gen.getWidth();
            int h = gen.getHeight();

            BufferedImage origScaled = orig;
            if (orig.getWidth() != w || orig.getHeight() != h) {
                origScaled = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
                Graphics2D g = origScaled.createGraphics();
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                g.drawImage(orig, 0, 0, w, h, null);
                g.dispose();
            }

            double cx = w * preserveFaceCenterXRatio;
            double topY = h * preserveFaceTopRatio;
            double bottomY = h * preserveFaceBottomRatio;
            double cy = (topY + bottomY) * 0.5;
            double rx = Math.max(1.0, w * preserveFaceRadiusXRatio);
            double ry = Math.max(1.0, (bottomY - topY) * 0.5);
            double featherRatio = Math.max(0.05, Math.min(0.45, preserveFaceFeatherPx / Math.max(rx, ry)));

            BufferedImage result = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);

            for (int y = 0; y < h; y++) {
                double ny = (y - cy) / ry;
                for (int x = 0; x < w; x++) {
                    double nx = (x - cx) / rx;
                    double dist = Math.sqrt(nx * nx + ny * ny);

                    double alpha;
                    if (dist <= 1.0 - featherRatio) {
                        alpha = 1.0;
                    } else if (dist >= 1.0) {
                        alpha = 0.0;
                    } else {
                        double t = (dist - (1.0 - featherRatio)) / featherRatio;
                        alpha = 1.0 - (t * t * (3.0 - 2.0 * t));
                    }

                    if (alpha >= 0.999) {
                        result.setRGB(x, y, origScaled.getRGB(x, y));
                    } else if (alpha <= 0.001) {
                        result.setRGB(x, y, gen.getRGB(x, y));
                    } else {
                        int o = origScaled.getRGB(x, y);
                        int g = gen.getRGB(x, y);
                        int r = (int) Math.round(((o >> 16) & 0xFF) * alpha + ((g >> 16) & 0xFF) * (1.0 - alpha));
                        int gr = (int) Math.round(((o >> 8) & 0xFF) * alpha + ((g >> 8) & 0xFF) * (1.0 - alpha));
                        int b = (int) Math.round((o & 0xFF) * alpha + (g & 0xFF) * (1.0 - alpha));
                        result.setRGB(x, y, (0xFF << 24) | (r << 16) | (gr << 8) | b);
                    }
                }
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(result, "png", out);
            System.out.println("[TryOn] Preserved original face & beard with oval mask (y=" + Math.round(topY) + ".." + Math.round(bottomY) + "px).");
            return out.toByteArray();
        } catch (Exception e) {
            System.out.println("[TryOn] Face preservation blend skipped: " + e.getMessage());
            return generatedBytes;
        }
    }

    /**
     * Calls tonyassi/clothing-segmentation to keep ONLY the shirt ("Upper-clothes")
     * or pant ("Pants") so another model's face/body does not overlap the avatar.
     * Falls back to the original garment image if the segmentation Space is busy.
     */
    private DecodedImage extractGarmentOnly(DecodedImage garmentImg, String rawCategory) {
        try {
            String cat = rawCategory == null ? "" : rawCategory.trim().toLowerCase();
            List<String> targetLabels = (cat.contains("bottom") || cat.contains("trouser") || cat.contains("pant"))
                    ? List.of("Pants")
                    : List.of("Upper-clothes");

            System.out.println("[TryOn] Extracting garment only (" + targetLabels + ") via clothing-segmentation Space...");

            UploadResult segUpload = uploadToGradio(segmentationBaseUrl, garmentImg);
            List<Object> segData = Arrays.asList(fileData(segUpload.serverPath), targetLabels);

            String completedJson = callGradioEndpoint(segmentationBaseUrl, segUpload.apiPrefix, "predict", segData);
            String segOutputUrl = extractOutputUrl(segmentationBaseUrl, segUpload.apiPrefix, completedJson);

            byte[] segBytes = downloadBytes(segOutputUrl);
            System.out.println("[TryOn] Garment extraction succeeded (" + segBytes.length + " bytes).");
            return new DecodedImage(segBytes, "image/png", "garment_only.png");
        } catch (Exception e) {
            System.out.println("[TryOn] Garment segmentation skipped, using original image: " + e.getMessage());
            return garmentImg;
        }
    }

    private String callGradioEndpoint(String targetBaseUrl, String apiPrefix, String endpointName, List<Object> data) throws Exception {
        String jsonBody = objectMapper.writeValueAsString(Map.of("data", data));

        String callUrl = targetBaseUrl + apiPrefix + "/call/" + endpointName;
        HttpRequest.Builder callReqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(callUrl))
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(30))
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
        addAuthHeaderIfPresent(callReqBuilder);

        HttpResponse<String> callRes = httpClient.send(callReqBuilder.build(), HttpResponse.BodyHandlers.ofString());
        if (callRes.statusCode() == 404 && apiPrefix.isEmpty()) {
            apiPrefix = "/gradio_api";
            callUrl = targetBaseUrl + apiPrefix + "/call/" + endpointName;
            HttpRequest.Builder retryBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(callUrl))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(30))
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
            addAuthHeaderIfPresent(retryBuilder);
            callRes = httpClient.send(retryBuilder.build(), HttpResponse.BodyHandlers.ofString());
        }

        if (callRes.statusCode() < 200 || callRes.statusCode() >= 300) {
            throw new RuntimeException("Gradio /call/" + endpointName + " failed (HTTP " + callRes.statusCode() + "): " + callRes.body());
        }

        String eventId = objectMapper.readTree(callRes.body()).path("event_id").asText(null);
        if (eventId == null || eventId.isBlank()) {
            throw new RuntimeException("Missing event_id from Gradio response: " + callRes.body());
        }

        String streamUrl = targetBaseUrl + apiPrefix + "/call/" + endpointName + "/" + eventId;
        HttpRequest.Builder streamReqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(streamUrl))
                .header("Accept", "text/event-stream")
                .timeout(Duration.ofMinutes(3))
                .GET();
        addAuthHeaderIfPresent(streamReqBuilder);

        HttpResponse<InputStream> streamRes = httpClient.send(streamReqBuilder.build(), HttpResponse.BodyHandlers.ofInputStream());
        if (streamRes.statusCode() < 200 || streamRes.statusCode() >= 300) {
            throw new RuntimeException("Gradio SSE stream failed (HTTP " + streamRes.statusCode() + ").");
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
                        String detail = (dataLine == null || dataLine.isBlank() || "null".equalsIgnoreCase(dataLine))
                                ? "Hugging Face ZeroGPU returned an empty error — usually because the free anonymous daily GPU limit was reached or the Space is busy. Try setting a free HF_TOKEN (from huggingface.co/settings/tokens) before running mvn spring-boot:run, or wait a minute and retry."
                                : dataLine;
                        throw new RuntimeException("Space error (" + endpointName + "): " + detail);
                    }
                    if ("complete".equalsIgnoreCase(lastEvent)) {
                        completedDataJson = dataLine;
                        break;
                    }
                }
            }
        }

        if (completedDataJson == null) {
            throw new RuntimeException("Space stream ended before completing " + endpointName + ".");
        }
        return completedDataJson;
    }

    private String extractOutputUrl(String targetBaseUrl, String apiPrefix, String completedDataJson) throws Exception {
        JsonNode resultArray = objectMapper.readTree(completedDataJson);
        if (!resultArray.isArray() || resultArray.isEmpty()) {
            throw new RuntimeException("Space returned an empty result.");
        }
        JsonNode firstOutput = resultArray.get(0);
        String outputUrl = firstOutput.path("url").asText(null);
        if (outputUrl == null || outputUrl.isBlank()) {
            String path = firstOutput.path("path").asText(null);
            if (path != null && !path.isBlank()) {
                outputUrl = targetBaseUrl + apiPrefix + "/file=" + path;
            }
        }
        if (outputUrl == null || outputUrl.isBlank()) {
            throw new RuntimeException("Could not find output image URL in response: " + firstOutput);
        }
        return outputUrl;
    }

    /**
     * Produces a short, neutral garment description so noisy e-commerce filenames/SKUs
     * don't bias the diffusion model toward athletic/muscular fashion models, and applies
     * the user's Untucked (default) or Tucked In preference.
     */
    private String buildDescription(TryOnRequest request) {
        String cat = request.getCategory() == null ? "" : request.getCategory().toLowerCase();
        String name = request.getGarmentName() == null ? "" : request.getGarmentName().toLowerCase();
        if (cat.contains("bottom") || cat.contains("trouser") || cat.contains("pant")) {
            return "regular fit trousers on an average natural build";
        }
        String tuckStyle = request.isTuckIn()
                ? "tucked neatly into the trousers at the waist"
                : "worn untucked hanging naturally below the waist over the trousers";
        if (name.contains("formal")) {
            return "regular fit formal shirt " + tuckStyle + " on an average natural build";
        }
        if (name.contains("tshirt") || name.contains("t-shirt") || name.contains("tee")) {
            return "regular fit t-shirt " + tuckStyle + " on an average natural build";
        }
        return "regular fit shirt " + tuckStyle + " on an average natural build";
    }

    private Map<String, Object> fileData(String serverPath) {
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("path", serverPath);
        meta.put("meta", Map.of("_type", "gradio.FileData"));
        return meta;
    }

    private UploadResult uploadToGradio(String targetBaseUrl, DecodedImage image) throws Exception {
        String[] prefixes = {"", "/gradio_api"};
        Exception lastErr = null;

        for (String prefix : prefixes) {
            String boundary = "----MyTrialRoomBoundary" + UUID.randomUUID();
            byte[] multipartBody = buildMultipartBody(boundary, image);

            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(targetBaseUrl + prefix + "/upload"))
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
            lastErr = new RuntimeException("Upload to " + targetBaseUrl + prefix + "/upload failed (HTTP " + res.statusCode() + "): " + res.body());
        }

        throw lastErr != null ? lastErr : new RuntimeException("Failed to upload image to " + targetBaseUrl);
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

    private byte[] downloadBytes(String url) throws Exception {
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(45))
                .GET();
        addAuthHeaderIfPresent(reqBuilder);

        HttpResponse<byte[]> res = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofByteArray());
        if (res.statusCode() < 200 || res.statusCode() >= 300) {
            throw new RuntimeException("Failed to download image (HTTP " + res.statusCode() + ").");
        }
        return res.body();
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
