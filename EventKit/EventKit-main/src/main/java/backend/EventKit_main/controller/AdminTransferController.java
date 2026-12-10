package backend.EventKit_main.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.service.AdminTransferService;
import backend.EventKit_main.service.WalletService;

/** /api/admin/** chi danh cho ADMIN (SecurityConfig). */
@RestController
@RequestMapping("/api/admin/transfers")
public class AdminTransferController {
    private final AdminTransferService service;
    private final WalletService walletService;

    public AdminTransferController(AdminTransferService service, WalletService walletService) {
        this.service = service;
        this.walletService = walletService;
    }

    public record TransferNote(String note) { }

    @GetMapping
    public ResponseEntity<Map<String, Object>> pending() {
        return ResponseEntity.ok(service.pending());
    }

    @PutMapping("/payouts/{id}")
    public ResponseEntity<Map<String, Object>> payoutDone(@PathVariable String id, @RequestBody TransferNote body) {
        service.markPayoutTransferred(id, body == null ? null : body.note());
        return ResponseEntity.ok(Map.of("ok", true));
    }

    /** Duyet yeu cau rut vi ma khong chuyen tien that (demo) */
    @PutMapping("/withdrawals/{id}/simulate")
    public ResponseEntity<Map<String, Object>> withdrawSimulate(@PathVariable String id) {
        walletService.simulate(id);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PutMapping("/withdrawals/{id}/reject")
    public ResponseEntity<Map<String, Object>> withdrawReject(@PathVariable String id, @RequestBody(required = false) TransferNote body) {
        walletService.reject(id, body == null ? null : body.note());
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PutMapping("/refunds/{id}")
    public ResponseEntity<Map<String, Object>> refundDone(@PathVariable String id, @RequestBody TransferNote body) {
        service.markRefundTransferred(id, body == null ? null : body.note());
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
