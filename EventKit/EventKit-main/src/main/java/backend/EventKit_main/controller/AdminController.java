package backend.EventKit_main.controller;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.admin.KycDecisionRequest;
import backend.EventKit_main.dto.admin.RejectRequest;
import backend.EventKit_main.dto.admin.ResolveDisputeRequest;
import backend.EventKit_main.dto.dispute.DisputeResponse;
import backend.EventKit_main.dto.item.ItemResponse;
import backend.EventKit_main.dto.kyc.KycResponse;
import backend.EventKit_main.dto.rental.RentalResponse;
import backend.EventKit_main.service.AdminService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    public AdminController(AdminService adminService) { this.adminService = adminService; }

    @GetMapping("/users")
    public ResponseEntity<List<UserResponse>> users() { return ResponseEntity.ok(adminService.users()); }

    @PutMapping("/users/{id}/lock")
    public ResponseEntity<UserResponse> toggleLock(@PathVariable Long id) { return ResponseEntity.ok(adminService.toggleLock(id)); }

    @GetMapping("/items")
    public ResponseEntity<List<ItemResponse>> items() { return ResponseEntity.ok(adminService.items()); }

    @PutMapping("/items/{id}/approve")
    public ResponseEntity<ItemResponse> approve(@PathVariable Long id) { return ResponseEntity.ok(adminService.approveItem(id)); }

    @PutMapping("/items/{id}/reject")
    public ResponseEntity<ItemResponse> reject(@PathVariable Long id, @RequestBody RejectRequest req) { return ResponseEntity.ok(adminService.rejectItem(id, req.getReason())); }

    @GetMapping("/kyc")
    public ResponseEntity<List<KycResponse>> kyc() { return ResponseEntity.ok(adminService.kycApplications()); }

    @PutMapping("/kyc/{userId}")
    public ResponseEntity<KycResponse> decideKyc(@PathVariable Long userId, @RequestBody KycDecisionRequest req) {
        return ResponseEntity.ok(adminService.decideKyc(userId, req.getStatus(), req.getReason()));
    }

    @GetMapping("/rentals")
    public ResponseEntity<List<RentalResponse>> rentals() { return ResponseEntity.ok(adminService.rentals()); }

    @GetMapping("/disputes")
    public ResponseEntity<List<DisputeResponse>> disputes() { return ResponseEntity.ok(adminService.disputes()); }

    @PutMapping("/disputes/{id}/resolve")
    public ResponseEntity<DisputeResponse> resolve(@PathVariable String id, @RequestBody ResolveDisputeRequest req) {
        return ResponseEntity.ok(adminService.resolveDispute(id, req.getRenterRefundPct(), req.getResolution()));
    }
}
