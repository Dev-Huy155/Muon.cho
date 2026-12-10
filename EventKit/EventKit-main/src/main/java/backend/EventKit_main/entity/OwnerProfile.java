package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "OWNER_PROFILES")
@Getter
@Setter
public class OwnerProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "OWNER_PROFILE_ID")
    private Long id;

    @OneToOne
    @JoinColumn(name = "USER_ID", nullable = false, unique = true)
    private User user;

    @Column(name = "SHOP_NAME")
    private String shopName;

    @Column(name = "PICKUP_ADDRESS")
    private String pickupAddress;

    @Column(name = "BANK_ACCOUNT")
    private String bankAccount;

    // ---- Buoc 1: gian hang ----
    @Column(name = "CITY")
    private String city;

    @Column(name = "DISTRICT")
    private String district;

    @Column(name = "ADDRESS_DETAIL")
    private String addressDetail;

    /** 1 = cho khach den lay */
    @Column(name = "DELIVERY_PICKUP")
    private Integer deliveryPickup = 1;

    /** 1 = giao tan noi */
    @Column(name = "DELIVERY_SHIP")
    private Integer deliveryShip = 0;

    // ---- Buoc 2: tai khoan nhan tien (tach rieng de tao ma VietQR) ----
    /** Ma BIN ngan hang theo NAPAS, vd 970436 = Vietcombank */
    @Column(name = "BANK_BIN")
    private String bankBin;

    @Column(name = "BANK_NAME")
    private String bankName;

    @Column(name = "BANK_ACCOUNT_NO")
    private String bankAccountNo;

    /** IN HOA KHONG DAU, phai trung ten tren CCCD */
    @Column(name = "BANK_ACCOUNT_NAME")
    private String bankAccountName;

    /** 0 = chua xong, 1 = xong gian hang, 2 = xong tai khoan nhan tien (buoc 3 la KYC, doc tu USERS.KYC_STATUS) */
    @Column(name = "ONBOARDING_STEP")
    private Integer onboardingStep = 0;

    @Column(name = "VERIFIED_AT")
    private LocalDateTime verifiedAt;

    @Column(name = "CREATED_AT", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() { createdAt = LocalDateTime.now(); }
}
