package backend.EventKit_main.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.dto.owner.BankStepRequest;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.RefundAccountService;

/** Nguoi thue: tai khoan nhan hoan tien + cac khoan hoan cua toi. */
@RestController
@RequestMapping("/api/users/me")
public class RefundAccountController {
    private final RefundAccountService service;
    private final CurrentUser currentUser;

    public RefundAccountController(RefundAccountService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping("/refund-bank")
    public Map<String, Object> bank() {
        return service.mine(currentUser.getUserId());
    }

    /** Gui OTP ve email truoc khi luu / doi tai khoan */
    @PostMapping("/refund-bank/otp")
    public ResponseEntity<Void> otp() {
        service.sendOtp(currentUser.getUserId());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/refund-bank")
    public Map<String, Object> save(@RequestBody BankStepRequest req) {
        return service.save(currentUser.getUserId(), req);
    }

    @GetMapping("/refunds")
    public List<Map<String, Object>> refunds() {
        return service.myRefunds(currentUser.getUserId());
    }
}
