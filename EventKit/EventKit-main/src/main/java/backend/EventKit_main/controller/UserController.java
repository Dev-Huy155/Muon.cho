package backend.EventKit_main.controller;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.UserUpdateRequest;
import backend.EventKit_main.dto.auth.ChangePasswordRequest;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.AuthService;
import backend.EventKit_main.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;
    private final AuthService authService;
    private final CurrentUser currentUser;

    public UserController(UserService userService, AuthService authService, CurrentUser currentUser) {
        this.userService = userService;
        this.authService = authService;
        this.currentUser = currentUser;
    }

    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateMe(@RequestBody UserUpdateRequest req) {
        return ResponseEntity.ok(userService.update(currentUser.getUserId(), req));
    }

    /** Doi mat khau khi dang dang nhap. Body: {"currentPassword":"...","newPassword":"..."} */
    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        authService.changePassword(currentUser.getUserId(), req);
        return ResponseEntity.noContent().build();
    }
}
