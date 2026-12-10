package backend.EventKit_main.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/** Tai khoan ngan hang nguoi thue dung de nhan hoan coc / hoan tien huy don. */
@Entity
@Table(name = "RENTER_BANKS")
@Getter
@Setter
public class RenterBank {
    @Id
    @Column(name = "USER_ID")
    private Long userId;

    /** Ma BIN NAPAS 6 so (dung tao VietQR) */
    @Column(name = "BANK_BIN", nullable = false, length = 10)
    private String bankBin;

    @Column(name = "BANK_NAME", nullable = false, length = 100)
    private String bankName;

    @Column(name = "ACCOUNT_NO", nullable = false, length = 30)
    private String accountNo;

    /** In hoa khong dau, vd NGUYEN THU HIEN */
    @Column(name = "ACCOUNT_NAME", nullable = false, length = 60)
    private String accountName;

    @Column(name = "UPDATED_AT", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        updatedAt = LocalDateTime.now();
    }
}
