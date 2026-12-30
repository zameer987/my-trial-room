package com.mytrialroom.dto;

public class TryOnRequest {
    private String modelImage;
    private String garmentImage;
    private String category;
    private String garmentName;

    public String getModelImage() {
        return modelImage;
    }

    public void setModelImage(String modelImage) {
        this.modelImage = modelImage;
    }

    public String getGarmentImage() {
        return garmentImage;
    }

    public void setGarmentImage(String garmentImage) {
        this.garmentImage = garmentImage;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getGarmentName() {
        return garmentName;
    }

    public void setGarmentName(String garmentName) {
        this.garmentName = garmentName;
    }
}
