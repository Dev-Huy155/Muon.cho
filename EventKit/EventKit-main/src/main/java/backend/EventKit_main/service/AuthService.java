package backend.EventKit_main.service;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.auth.*;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.UnauthorizedException;
import backend.EventKit_main.repository.UserRepository;
import backend.EventKit_main.security.JwtUtil;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final OtpService otpService;
    private final RefreshTokenService refreshTokenService;
    private final EmailService emailService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil,
                        OtpService otpService, RefreshTokenService refreshTokenService, EmailService emailService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.otpService = otpService;
        this.refreshTokenService = refreshTokenService;
        this.emailService = emailService;
    }

    /** Buoc xac nhan OTP (chua doi mat khau) - de bao sai ma ngay, khong bat nhap mat khau moi roi moi bao loi. */
    public void verifyOtp(VerifyOtpRequest req) {
        String purpose = "REGISTER".equalsIgnoreCase(req.getPurpose()) ? "REGISTER" : "RESET_PASSWORD";
        otpService.check(req.getEmail(), purpose, req.getOtp());
    }

    /** Buoc 1: nguoi dung nhap email -> he thong gui OTP qua email that. */
    public void sendRegisterOtp(String email) {
        if (userRepository.existsByEmail(email)) {
            throw new BadRequestException("Email này đã được đăng ký");
        }
        otpService.sendOtp(email, "REGISTER");
    }

    public void sendResetPasswordOtp(String email) {
        if (!userRepository.existsByEmail(email)) {
            throw new BadRequestException("Email này chưa có tài khoản");
        }
        otpService.sendOtp(email, "RESET_PASSWORD");
    }

    /** Buoc 2: xac thuc OTP dung + tao tai khoan that. */
    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new BadRequestException("Email này đã được đăng ký");
        }
        otpService.verify(req.getEmail(), "REGISTER", req.getOtp());

        User user = new User();
        user.setFullName(req.getName());
        user.setEmail(req.getEmail());
        user.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        user.setPhone(req.getPhone());
        user.setCity(req.getCity());
        user.setIsOwner(0);
        user.setIsAdmin(0);
        user.setEmailVerified(1); // da xac thuc qua OTP roi

        User saved = userRepository.save(user);
        return buildResponse(saved);
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        User user = userRepository.findByEmail(req.getEmail().trim())
                .orElseThrow(() -> new BadRequestException("Email này chưa có tài khoản"));
        otpService.verify(req.getEmail(), "RESET_PASSWORD", req.getOtp());
        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
        refreshTokenService.revokeAll(user.getId()); // dang xuat moi thiet bi dang dang nhap
        emailService.sendPasswordChanged(user.getEmail(), user.getFullName(), true);
    }

    /** Nguoi dung dang dang nhap tu doi mat khau (can mat khau hien tai). */
    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("Không tìm thấy người dùng"));
        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu hiện tại không đúng. Nếu bạn đăng nhập bằng Google/Facebook "
                    + "và chưa có mật khẩu, hãy dùng \"Quên mật khẩu\" để tạo mật khẩu");
        }
        if (passwordEncoder.matches(req.getNewPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
        refreshTokenService.revokeAll(user.getId()); // cac thiet bi khac phai dang nhap lai
        emailService.sendPasswordChanged(user.getEmail(), user.getFullName(), false);
    }

    /** Dang xuat: thu hoi refresh token cua thiet bi nay. */
    public void logout(String refreshToken) {
        if (refreshToken != null && !refreshToken.isBlank()) refreshTokenService.revoke(refreshToken);
    }

    public AuthResponse login(LoginRequest req, boolean adminOnly) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new UnauthorizedException("Email hoặc mật khẩu không đúng"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new UnauthorizedException("Email hoặc mật khẩu không đúng");
        }
        if (user.isLockedFlag()) throw new UnauthorizedException("Tài khoản của bạn đã bị khóa");
        if (adminOnly && !user.isAdminFlag()) throw new UnauthorizedException("Tài khoản này không có quyền quản trị");
        return buildResponse(user);
    }

    public AuthResponse refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new UnauthorizedException("Thiếu refresh token");
        }
        User user = refreshTokenService.validateAndGetUser(refreshToken);
        if (user.isLockedFlag()) throw new UnauthorizedException("Tài khoản của bạn đã bị khóa");
        return buildResponse(user);
    }

    /** Dung chung cho dang nhap mang xa hoi: cap JWT + refresh token cho 1 user da xac thuc. */
    public AuthResponse issueFor(User user) {
        if (user.isLockedFlag()) throw new UnauthorizedException("Tài khoản của bạn đã bị khóa");
        return buildResponse(user);
    }

    private AuthResponse buildResponse(User user) {
        String token = jwtUtil.generateToken(user.getId(), user.getEmail(), user.isAdminFlag());
        String refreshToken = refreshTokenService.issue(user);
        return new AuthResponse(token, refreshToken, UserResponse.from(user));
    }
}
