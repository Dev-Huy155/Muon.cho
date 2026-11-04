package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

/** Ma OTP 6 so gui qua email, dung cho dang ky tai khoan va quen mat khau. */
@Entity
@Table(name = "OTP_CODES")
@Getter
@Setter
public class OtpCode {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "OTP_ID")
    private Long id;

    @Column(name = "EMAIL", nullable = false)
    private String email;

    @Column(name = "CODE", nullable = false, length = 6)
    private String code;

    @Column(name = "PURPOSE", nullable = false)
    private String purpose; // REGISTER, RESET_PASSWORD

    @Column(name = "USED")
    private Integer used = 0;

    @Column(name = "EXPIRES_AT", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() { createdAt = LocalDateTime.now(); }
}
