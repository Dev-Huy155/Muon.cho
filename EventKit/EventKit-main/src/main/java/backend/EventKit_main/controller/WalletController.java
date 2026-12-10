package backend.EventKit_main.controller;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.WalletService;

/** Vi Muon.Cho cua nguoi dung: so du, lich su, rut ve ngan hang. */
@RestController
@RequestMapping("/api/wallet")
public class WalletController {
    private final WalletService walletService;
    private final CurrentUser currentUser;

    public WalletController(WalletService walletService, CurrentUser currentUser) {
        this.walletService = walletService;
        this.currentUser = currentUser;
    }

    public record WithdrawReq(Long amount) { }

    @GetMapping
    public Map<String, Object> summary() {
        return walletService.summary(currentUser.getUserId());
    }

    /** amount bo trong = rut het so du */
    @PostMapping("/withdraw")
    public Map<String, Object> withdraw(@RequestBody(required = false) WithdrawReq req) {
        return walletService.withdraw(currentUser.getUserId(), req == null ? null : req.amount());
    }
}
