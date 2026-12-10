package backend.EventKit_main.controller;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.auth.*;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.AuthService;
import backend.EventKit_main.service.SocialAuthService;
import backend.EventKit_main.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final SocialAuthService socialAuthService;
    private final UserService userService;
    private final CurrentUser currentUser;

    public AuthController(AuthService authService, SocialAuthService socialAuthService,
                          UserService userService, CurrentUser currentUser) {
        this.authService = authService;
        this.socialAuthService = socialAuthService;
        this.userService = userService;
        this.currentUser = currentUser;
    }

    /** Buoc 1 cua dang ky: gui OTP qua email that. */
    @PostMapping("/send-otp")
    public ResponseEntity<Void> sendOtp(@Valid @RequestBody OtpSendRequest req) {
        if ("RESET_PASSWORD".equalsIgnoreCase(req.getPurpose())) authService.sendResetPasswordOtp(req.getEmail());
        else authService.sendRegisterOtp(req.getEmail());
        return ResponseEntity.noContent().build();
    }

    /** Buoc 2: xac thuc OTP + tao tai khoan. */
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.ok(authService.register(req));
    }

    /** Kiem tra ma OTP truoc (chua dung ma) - FE goi o buoc "Xac nhan" cua quen mat khau. */
    @PostMapping("/verify-otp")
    public ResponseEntity<Void> verifyOtp(@Valid @RequestBody VerifyOtpRequest req) {
        authService.verifyOtp(req);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        authService.resetPassword(req);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req, false));
    }

    @PostMapping("/admin/login")
    public ResponseEntity<AuthResponse> adminLogin(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req, true));
    }

    /** FE goi khi access token het han (401) de lay token moi ma khong can dang nhap lai. */
    /** Dang nhap / dang ky bang Google. Body: {"accessToken":"..."} lay tu popup Google. */
    @PostMapping("/google")
    public ResponseEntity<AuthResponse> google(@Valid @RequestBody SocialLoginRequest req) {
        return ResponseEntity.ok(socialAuthService.loginWithGoogle(req.getAccessToken()));
    }

    /** Dang nhap / dang ky bang Facebook. Body: {"accessToken":"..."} lay tu FB.login(). */
    @PostMapping("/facebook")
    public ResponseEntity<AuthResponse> facebook(@Valid @RequestBody SocialLoginRequest req) {
        return ResponseEntity.ok(socialAuthService.loginWithFacebook(req.getAccessToken()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(@RequestBody RefreshRequest req) {
        return ResponseEntity.ok(authService.refresh(req.getRefreshToken()));
    }

    /** Dang xuat: thu hoi refresh token cua thiet bi nay. Body: {"refreshToken":"..."} */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestBody(required = false) RefreshRequest req) {
        authService.logout(req == null ? null : req.getRefreshToken());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me() {
        return ResponseEntity.ok(userService.getById(currentUser.getUserId()));
    }
}
