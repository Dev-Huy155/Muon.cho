package backend.EventKit_main.service;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;

    @Value("${spring.mail.username:}")
    private String fromAddress;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSenderProvider = mailSenderProvider;
    }

    public void sendOtp(String toEmail, String code, String purpose) {
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            throw new IllegalStateException(
                "Chưa cấu hình SMTP: thêm spring.mail.host, spring.mail.username, "
                + "spring.mail.password vào application.properties");
        }
        String subject = "REGISTER".equals(purpose)
                ? "[EventKit] Mã xác thực đăng ký tài khoản"
                : "[EventKit] Mã xác thực đặt lại mật khẩu";
        String body = "Mã xác thực của bạn là: " + code + "\n"
                + "Mã có hiệu lực trong 5 phút. Không chia sẻ mã này cho bất kỳ ai.";

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(toEmail);
        message.setSubject(subject);
        message.setText(body);
        mailSender.send(message);
    }
}
