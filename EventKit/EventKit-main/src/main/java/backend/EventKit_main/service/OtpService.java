package backend.EventKit_main.service;

import backend.EventKit_main.entity.OtpCode;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.repository.OtpCodeRepository;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
public class OtpService {

    private static final int EXPIRE_MINUTES = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OtpCodeRepository otpCodeRepository;
    private final EmailService emailService;

    public OtpService(OtpCodeRepository otpCodeRepository, EmailService emailService) {
        this.otpCodeRepository = otpCodeRepository;
        this.emailService = emailService;
    }

    /** purpose: REGISTER | RESET_PASSWORD */
    public void sendOtp(String email, String purpose) {
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));

        OtpCode otp = new OtpCode();
        otp.setEmail(email);
        otp.setCode(code);
        otp.setPurpose(purpose);
        otp.setExpiresAt(LocalDateTime.now().plusMinutes(EXPIRE_MINUTES));
        otpCodeRepository.save(otp);

        try {
            emailService.sendOtp(email, code, purpose);
        } catch (Exception e) {
            // Khong de loi SMTP lam crash luong dang ky - nem ra thong bao ro rang de FE hien thi
            throw new BadRequestException("Không gửi được email OTP. Kiểm tra lại cấu hình SMTP (spring.mail.*) trong application.properties. Chi tiết: " + e.getMessage());
        }
    }

    /** Kiem tra OTP hop le va danh dau da dung (dung 1 lan). Nem loi neu sai/het han. */
    public void verify(String email, String purpose, String code) {
        OtpCode otp = otpCodeRepository.findTopByEmailAndPurposeAndUsedOrderByCreatedAtDesc(email, purpose, 0)
                .orElseThrow(() -> new BadRequestException("Chưa có mã OTP nào được gửi cho email này"));

        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("Mã OTP đã hết hạn, vui lòng yêu cầu gửi lại");
        }
        if (!otp.getCode().equals(code)) {
            throw new BadRequestException("Mã OTP không đúng");
        }
        otp.setUsed(1);
        otpCodeRepository.save(otp);
    }
}
