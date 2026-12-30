package com.mytrialroom.controller;

import com.mytrialroom.dto.TryOnRequest;
import com.mytrialroom.dto.TryOnResponse;
import com.mytrialroom.service.HuggingFaceTryOnService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class TryOnController {

    private final HuggingFaceTryOnService tryOnService;

    public TryOnController(HuggingFaceTryOnService tryOnService) {
        this.tryOnService = tryOnService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "ok",
                "provider", "Hugging Face Space (yisol/IDM-VTON)",
                "apiKeyRequired", false,
                "hfTokenConfigured", tryOnService.isTokenConfigured()
        ));
    }

    @PostMapping("/try-on")
    public ResponseEntity<TryOnResponse> tryOn(@RequestBody TryOnRequest request) {
        try {
            TryOnResponse response = tryOnService.runTryOn(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(TryOnResponse.failure(e.getMessage()));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(TryOnResponse.failure("Try-on request was interrupted."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(TryOnResponse.failure(e.getMessage()));
        }
    }
}
