package backend.EventKit_main.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import jakarta.mail.internet.MimeMessage;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${spring.mail.username:}")
    private String fromAddress;

    /** Ten hien thi o o "Nguoi gui" */
    @Value("${app.mail.from-name:Mượn.Chợ}")
    private String fromName;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSenderProvider = mailSenderProvider;
    }

    public void sendOtp(String toEmail, String code, String purpose) {
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null || fromAddress == null || fromAddress.isBlank()) {
            throw new IllegalStateException(
                "Chưa cấu hình email: đặt MAIL_USERNAME và MAIL_PASSWORD (Gmail App Password) trong file .env");
        }
        String action = "REGISTER".equals(purpose) ? "đăng ký tài khoản"
                : "CHANGE_BANK".equals(purpose) ? "đổi tài khoản nhận tiền"
                : "đặt lại mật khẩu";
        String subject = "[Mượn.Chợ] Mã " + action + ": " + code;
        String text = "Mã xác thực để " + action + " của bạn là: " + code + "\n"
                + "Mã có hiệu lực trong " + OtpService.EXPIRE_MINUTES + " phút và chỉ dùng được 1 lần.\n"
                + "Không chia sẻ mã này cho bất kỳ ai, kể cả nhân viên Mượn.Chợ.\n"
                + "Nếu bạn không yêu cầu, hãy bỏ qua email này.";
        String html = layout(
                "Mã xác thực " + action,
                "<p style=\"margin:0 0 16px\">Dùng mã dưới đây để " + action + ":</p>"
                + "<div style=\"font:700 34px/1 'Courier New',monospace;letter-spacing:10px;color:#FF5428;"
                + "background:#FFF4EE;border:1px dashed #FFB59C;border-radius:12px;padding:18px 0;text-align:center\">"
                + code + "</div>"
                + "<p style=\"margin:16px 0 0;color:#55525F\">Mã có hiệu lực trong <b>" + OtpService.EXPIRE_MINUTES
                + " phút</b> và chỉ dùng được 1 lần. Không chia sẻ mã này cho bất kỳ ai, kể cả nhân viên Mượn.Chợ.</p>"
                + "<p style=\"margin:12px 0 0;color:#8A8693;font-size:13px\">Nếu bạn không yêu cầu, hãy bỏ qua email này. "
                + "Tài khoản của bạn vẫn an toàn.</p>");
        try {
            send(mailSender, toEmail, subject, text, html);
        } catch (Exception e) {
            throw new IllegalStateException(e.getMessage(), e);
        }
    }

    /** Bao cho chu tai khoan biet mat khau vua bi doi (phat hien bi chiem tai khoan). */
    @Async
    public void sendPasswordChanged(String toEmail, String fullName, boolean viaReset) {
        if (toEmail == null || toEmail.isBlank()) return;
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null || fromAddress == null || fromAddress.isBlank()) return;
        String name = fullName == null || fullName.isBlank() ? "bạn" : escape(fullName);
        String how = viaReset ? "bằng chức năng Quên mật khẩu (mã OTP qua email)" : "trong trang Tài khoản";
        String when = java.time.LocalDateTime.now()
                .format(java.time.format.DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM/yyyy"));
        String text = "Chào " + name + ",\nMật khẩu tài khoản Mượn.Chợ của bạn vừa được đổi " + how + " lúc " + when
                + ".\nMọi thiết bị khác đã được đăng xuất.\n"
                + "Nếu không phải bạn, hãy dùng Quên mật khẩu để đặt lại ngay và liên hệ hỗ trợ.";
        String html = layout("Mật khẩu đã được thay đổi",
                "<p style=\"margin:0 0 12px\">Chào " + name + ",</p>"
                + "<p style=\"margin:0 0 12px\">Mật khẩu tài khoản Mượn.Chợ của bạn vừa được đổi " + how
                + " lúc <b>" + when + "</b>. Mọi thiết bị khác đã được đăng xuất.</p>"
                + "<p style=\"margin:0;padding:12px 14px;background:#FFF7E6;border-radius:10px;color:#8A5300\">"
                + "Nếu <b>không phải bạn</b> đổi mật khẩu, hãy dùng <b>Quên mật khẩu</b> để đặt lại ngay "
                + "và liên hệ hỗ trợ.</p>");
        try {
            send(mailSender, toEmail, "[Mượn.Chợ] Mật khẩu của bạn vừa được thay đổi", text, html);
        } catch (Exception e) {
            log.warn("Khong gui duoc email bao doi mat khau toi {}: {}", toEmail, e.getMessage());
        }
    }

    private void send(JavaMailSender mailSender, String to, String subject, String text, String html) throws Exception {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom(fromAddress, fromName);
        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(text, html); // ban chu thuong + ban HTML
        mailSender.send(message);
    }

    private static String escape(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    /** Khung email chung: logo, tieu de, noi dung, chan trang. */
    private static String layout(String title, String content) {
        return "<div style=\"background:#F6F1EE;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#1D1B26\">"
                + "<div style=\"max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden\">"
                + "<div style=\"background:#FF5428;padding:18px 24px;color:#fff;font:800 20px Arial\">MƯỢN.CHỢ</div>"
                + "<div style=\"padding:24px;font-size:15px;line-height:1.55\">"
                + "<h1 style=\"margin:0 0 16px;font-size:20px\">" + title + "</h1>" + content + "</div>"
                + "<div style=\"padding:14px 24px;background:#FAF7F5;color:#8A8693;font-size:12px\">"
                + "Email tự động từ Mượn.Chợ, vui lòng không trả lời.</div></div></div>";
    }

    /**
     * Email thong bao (don thue doi trang thai, giai ngan, hoan tien...). Chay bat dong bo:
     * khong lam cham request va loi gui mail khong lam hong giao dich. Chua cau hinh SMTP thi bo qua.
     */
    @Async
    public void sendNotification(String toEmail, String subject, String body) {
        if (toEmail == null || toEmail.isBlank()) return;
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null || fromAddress == null || fromAddress.isBlank()) return;
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(toEmail);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
        } catch (Exception e) {
            log.warn("Khong gui duoc email thong bao toi {}: {}", toEmail, e.getMessage());
        }
    }
}
