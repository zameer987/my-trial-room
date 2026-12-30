# My Trial Room — React + Webpack 5 + Spring Boot 3 (Free Try-On)

Virtual dressing room with a 360° luxury dressing-room avatar and **free AI virtual try-on** powered by a **Spring Boot 3** backend calling the public **`yisol/IDM-VTON`** Hugging Face Space (no paid API key or credit card needed).

## How to Run in VS Code

### 1. Start the Spring Boot backend (Terminal 1)
Requires **Java 17+** and **Maven**. No API key required:

```bash
cd backend
mvn spring-boot:run
```

Backend runs at `http://localhost:8080`. Verify by opening `http://localhost:8080/api/health` in your browser.

*(Optional: If you hit Hugging Face's anonymous ZeroGPU daily limit, you can export a free `HF_TOKEN` from `huggingface.co/settings/tokens` before running `mvn spring-boot:run`.)*

### 2. Start the React + Webpack frontend (Terminal 2)
```bash
npm install
npm run dev
```

Frontend runs at `http://localhost:3000` and proxies `/api/*` to `http://localhost:8080`.

### 3. Try on an uploaded product image
1. In the right sidebar, upload a garment image via **Photo** (JPEG/PNG/WebP).
2. Click **Wear This on Avatar**.
3. Wait ~15–30 seconds (depends on free ZeroGPU queue). The generated look loads directly on the stage.

*Note: `yisol/IDM-VTON` auto-masks **tops/shirts** best and is licensed **CC BY-NC-SA 4.0** (personal/non-commercial use).*
