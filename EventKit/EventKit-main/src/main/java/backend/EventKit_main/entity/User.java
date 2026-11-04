package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "USERS")
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "USER_ID")
    private Long id;

    @Column(name = "FULL_NAME", nullable = false)
    private String fullName;

    @Column(name = "EMAIL", nullable = false, unique = true)
    private String email;

    @Column(name = "PASSWORD_HASH", nullable = false)
    private String passwordHash;

    @Column(name = "PHONE")
    private String phone;

    @Column(name = "AVATAR_URL")
    private String avatarUrl;

    @Column(name = "IS_OWNER")
    private Integer isOwner = 0;

    @Column(name = "IS_ADMIN")
    private Integer isAdmin = 0;

    @Column(name = "STATUS")
    private String status = "ACTIVE";

    @Column(name = "CITY")
    private String city;

    @Column(name = "KYC_STATUS")
    private String kycStatus = "none";

    @Column(name = "KYC_REJECTED_REASON")
    private String kycRejectedReason;

    @Column(name = "IS_LOCKED")
    private Integer isLocked = 0;

    @Column(name = "EMAIL_VERIFIED")
    private Integer emailVerified = 0;

    /** local | google | facebook */
    @Column(name = "AUTH_PROVIDER")
    private String authProvider = "local";

    /** ID cua user ben Google/Facebook (sub / id), null neu dang ky bang email. */
    @Column(name = "PROVIDER_ID")
    private String providerId;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "UPDATED_AT")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() { createdAt = LocalDateTime.now(); updatedAt = LocalDateTime.now(); }

    @PreUpdate
    protected void onUpdate() { updatedAt = LocalDateTime.now(); }

    public boolean isOwnerFlag() { return isOwner != null && isOwner == 1; }
    public boolean isAdminFlag() { return isAdmin != null && isAdmin == 1; }
    public boolean isLockedFlag() { return isLocked != null && isLocked == 1; }
    public boolean isEmailVerifiedFlag() { return emailVerified != null && emailVerified == 1; }
}
