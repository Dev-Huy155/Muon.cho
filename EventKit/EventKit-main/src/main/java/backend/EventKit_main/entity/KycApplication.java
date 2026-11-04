package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "KYC_APPLICATIONS")
@Getter
@Setter
public class KycApplication {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "KYC_ID")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "USER_ID", nullable = false)
    private User user;

    @Column(name = "STATUS")
    private String status = "pending";

    @Column(name = "REJECTED_REASON")
    private String rejectedReason;

    @Column(name = "ID_FRONT_URL", nullable = false)
    private String idFrontUrl;

    @Column(name = "ID_BACK_URL", nullable = false)
    private String idBackUrl;

    @Column(name = "SELFIE_URL", nullable = false)
    private String selfieUrl;

    @Column(name = "SUBMITTED_AT", updatable = false)
    private LocalDateTime submittedAt;

    @PrePersist
    protected void onCreate() { submittedAt = LocalDateTime.now(); }
}
