package backend.EventKit_main.controller;

import backend.EventKit_main.dto.payout.PayoutResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.PayoutService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/payouts")
public class PayoutController {
    private final PayoutService payoutService;
    private final CurrentUser currentUser;

    public PayoutController(PayoutService payoutService, CurrentUser currentUser) {
        this.payoutService = payoutService;
        this.currentUser = currentUser;
    }

    @GetMapping("/mine")
    public ResponseEntity<List<PayoutResponse>> mine() { return ResponseEntity.ok(payoutService.getMine(currentUser.getUserId())); }
}
