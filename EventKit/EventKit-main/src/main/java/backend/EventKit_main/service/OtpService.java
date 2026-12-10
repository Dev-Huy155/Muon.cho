package backend.EventKit_main.service;

import backend.EventKit_main.entity.OtpCode;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.repository.OtpCodeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Ma OTP 6 so gui qua email (dang ky, quen mat khau).
 * Chong lam dung: cho 60s giua 2 lan gui, toi da 5 lan gui / email / gio,
 * nhap sai 5 lan thi ma bi huy, gui ma moi thi ma cu het hieu luc.
 */
@Service
public class OtpService {

    public static final int EXPIRE_MINUTES = 5;
    private static final int RESEND_COOLDOWN_SECONDS = 60;
    private static final int MAX_SENDS_PER_HOUR = 5;
    private static final int MAX_WRONG_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OtpCodeRepository otpCodeRepository;
    private final EmailService emailService;
    /** So lan nhap sai theo OTP_ID (giu trong bo nho la du: ma chi song 5 phut). */
    private final Map<Long, Integer> wrongAttempts = new ConcurrentHashMap<>();

    public OtpService(OtpCodeRepository otpCodeRepository, EmailService emailService) {
        this.otpCodeRepository = otpCodeRepository;
        this.emailService = emailService;
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    /** purpose: REGISTER | RESET_PASSWORD */
    @Transactional
    public void sendOtp(String rawEmail, String purpose) {
        String email = normalize(rawEmail);
        LocalDateTime now = LocalDateTime.now();

        otpCodeRepository.findTopByEmailAndPurposeOrderByCreatedAtDesc(email, purpose).ifPresent(last -> {
            if (last.getCreatedAt() != null) {
                long waited = Duration.between(last.getCreatedAt(), now).getSeconds();
                if (waited < RESEND_COOLDOWN_SECONDS) {
                    throw new BadRequestException("Vui lòng đợi " + (RESEND_COOLDOWN_SECONDS - waited)
                            + " giây trước khi gửi lại mã");
                }
            }
        });
        if (otpCodeRepository.countByEmailAndCreatedAtAfter(email, now.minusHours(1)) >= MAX_SENDS_PER_HOUR) {
            throw new BadRequestException("Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 1 giờ");
        }

        // Ma cu het hieu luc khi co ma moi
        otpCodeRepository.findByEmailAndPurposeAndUsed(email, purpose, 0).forEach(old -> {
            old.setUsed(1);
            wrongAttempts.remove(old.getId());
        });

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        OtpCode otp = new OtpCode();
        otp.setEmail(email);
        otp.setCode(code);
        otp.setPurpose(purpose);
        otp.setExpiresAt(now.plusMinutes(EXPIRE_MINUTES));
        otpCodeRepository.save(otp);

        try {
            emailService.sendOtp(email, code, purpose);
        } catch (Exception e) {
            // Loi SMTP -> rollback (ma vua tao khong duoc luu) va bao ro cho FE
            throw new BadRequestException("Không gửi được email OTP. Kiểm tra lại cấu hình email (MAIL_USERNAME, MAIL_PASSWORD). Chi tiết: "
                    + e.getMessage());
        }
    }

    /** Kiem tra ma (khong danh dau da dung) - dung cho buoc "Xac nhan OTP" truoc khi nhap mat khau moi. */
    @Transactional(noRollbackFor = BadRequestException.class)
    public void check(String email, String purpose, String code) {
        find(normalize(email), purpose, code);
    }

    /** Kiem tra ma va danh dau da dung (chi dung duoc 1 lan). */
    @Transactional(noRollbackFor = BadRequestException.class)
    public void verify(String email, String purpose, String code) {
        OtpCode otp = find(normalize(email), purpose, code);
        otp.setUsed(1);
        otpCodeRepository.save(otp);
        wrongAttempts.remove(otp.getId());
    }

    private OtpCode find(String email, String purpose, String code) {
        OtpCode otp = otpCodeRepository.findTopByEmailAndPurposeAndUsedOrderByCreatedAtDesc(email, purpose, 0)
                .orElseThrow(() -> new BadRequestException("Mã OTP không còn hiệu lực, vui lòng yêu cầu gửi mã mới"));

        if (wrongAttempts.getOrDefault(otp.getId(), 0) >= MAX_WRONG_ATTEMPTS) {
            throw new BadRequestException("Bạn đã nhập sai quá " + MAX_WRONG_ATTEMPTS + " lần. Vui lòng yêu cầu gửi mã mới");
        }
        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            otp.setUsed(1);
            otpCodeRepository.save(otp);
            throw new BadRequestException("Mã OTP đã hết hạn, vui lòng yêu cầu gửi lại");
        }
        if (code == null || !otp.getCode().equals(code.trim())) {
            int wrong = wrongAttempts.merge(otp.getId(), 1, Integer::sum);
            if (wrong >= MAX_WRONG_ATTEMPTS) {
                // Giu bo dem trong bo nho: ke ca khi giao dich ben ngoai rollback, ma nay van bi khoa
                otp.setUsed(1);
                otpCodeRepository.save(otp);
                throw new BadRequestException("Bạn đã nhập sai quá " + MAX_WRONG_ATTEMPTS + " lần. Vui lòng yêu cầu gửi mã mới");
            }
            throw new BadRequestException("Mã OTP không đúng (còn " + (MAX_WRONG_ATTEMPTS - wrong) + " lần thử)");
        }
        return otp;
    }
}
