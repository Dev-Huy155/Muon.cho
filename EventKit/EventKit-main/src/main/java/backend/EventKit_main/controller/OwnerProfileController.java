package backend.EventKit_main.controller;

import backend.EventKit_main.dto.owner.BankStepRequest;
import backend.EventKit_main.dto.owner.OwnerProfileRequest;
import backend.EventKit_main.dto.owner.ShopStepRequest;
import backend.EventKit_main.dto.owner.OwnerProfileResponse;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.OwnerProfileService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/owner-profile")
public class OwnerProfileController {
    private final OwnerProfileService ownerProfileService;
    private final CurrentUser currentUser;

    public OwnerProfileController(OwnerProfileService ownerProfileService, CurrentUser currentUser) {
        this.ownerProfileService = ownerProfileService;
        this.currentUser = currentUser;
    }

    @PostMapping
    public ResponseEntity<OwnerProfileResponse> becomeOwner(@RequestBody OwnerProfileRequest req) {
        return ResponseEntity.ok(ownerProfileService.becomeOwner(currentUser.getUserId(), req));
    }

    /** Buoc 1: thong tin gian hang */
    @PutMapping("/shop")
    public ResponseEntity<OwnerProfileResponse> saveShop(@RequestBody ShopStepRequest req) {
        return ResponseEntity.ok(ownerProfileService.saveShop(currentUser.getUserId(), req));
    }

    /** Gui OTP ve email truoc khi doi tai khoan nhan tien */
    @PostMapping("/bank/otp")
    public ResponseEntity<Void> sendBankOtp() {
        ownerProfileService.sendBankOtp(currentUser.getUserId());
        return ResponseEntity.noContent().build();
    }

    /** Buoc 2: tai khoan nhan tien */
    @PutMapping("/bank")
    public ResponseEntity<OwnerProfileResponse> saveBank(@RequestBody BankStepRequest req) {
        return ResponseEntity.ok(ownerProfileService.saveBank(currentUser.getUserId(), req));
    }

    @GetMapping("/me")
    public ResponseEntity<OwnerProfileResponse> myProfile() {
        return ResponseEntity.ok(ownerProfileService.getMyProfile(currentUser.getUserId()));
    }

    @PutMapping("/me")
    public ResponseEntity<OwnerProfileResponse> update(@RequestBody OwnerProfileRequest req) {
        return ResponseEntity.ok(ownerProfileService.updateMyProfile(currentUser.getUserId(), req));
    }
}
