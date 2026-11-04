package backend.EventKit_main.controller;

import backend.EventKit_main.dto.kyc.KycRequest;
import backend.EventKit_main.dto.kyc.KycResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.KycService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/kyc")
public class KycController {
    private final KycService kycService;
    private final CurrentUser currentUser;

    public KycController(KycService kycService, CurrentUser currentUser) {
        this.kycService = kycService;
        this.currentUser = currentUser;
    }

    @PostMapping
    public ResponseEntity<KycResponse> submit(@Valid @RequestBody KycRequest req) { return ResponseEntity.ok(kycService.submit(currentUser.getUserId(), req)); }

    @GetMapping("/me")
    public ResponseEntity<KycResponse> mine() { return ResponseEntity.ok(kycService.getMine(currentUser.getUserId())); }
}
