package com.mytrialroom.dto;

public class TryOnResponse {
    private String imageUrl;
    private String predictionId;
    private String status;
    private String error;

    public TryOnResponse() {
    }

    public static TryOnResponse success(String predictionId, String imageUrl) {
        TryOnResponse res = new TryOnResponse();
        res.predictionId = predictionId;
        res.imageUrl = imageUrl;
        res.status = "completed";
        return res;
    }

    public static TryOnResponse failure(String error) {
        TryOnResponse res = new TryOnResponse();
        res.status = "failed";
        res.error = error;
        return res;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public String getPredictionId() {
        return predictionId;
    }

    public String getStatus() {
        return status;
    }

    public String getError() {
        return error;
    }
}
