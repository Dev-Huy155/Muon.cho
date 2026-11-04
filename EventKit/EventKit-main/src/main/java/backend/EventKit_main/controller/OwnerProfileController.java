package backend.EventKit_main.controller;

import backend.EventKit_main.dto.owner.OwnerProfileRequest;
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

    @GetMapping("/me")
    public ResponseEntity<OwnerProfileResponse> myProfile() {
        return ResponseEntity.ok(ownerProfileService.getMyProfile(currentUser.getUserId()));
    }

    @PutMapping("/me")
    public ResponseEntity<OwnerProfileResponse> update(@RequestBody OwnerProfileRequest req) {
        return ResponseEntity.ok(ownerProfileService.updateMyProfile(currentUser.getUserId(), req));
    }
}
