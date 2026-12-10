package backend.EventKit_main.service;

import backend.EventKit_main.dto.owner.BankStepRequest;
import backend.EventKit_main.dto.owner.OwnerProfileRequest;
import backend.EventKit_main.dto.owner.OwnerProfileResponse;
import backend.EventKit_main.dto.owner.ShopStepRequest;
import backend.EventKit_main.dto.owner.VietText;
import backend.EventKit_main.entity.OwnerProfile;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.OwnerProfileRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Dang ky nguoi cho thue theo 3 buoc (giong Kenh Nguoi Ban Shopee):
 *  1. Gian hang (ten, thanh pho, quan, dia chi, hinh thuc giao nhan)
 *  2. Tai khoan nhan tien (ngan hang, so TK, ten chu TK) - doi tai khoan da co phai nhap OTP email
 *  3. KYC (CCCD + selfie) - dung API /api/kyc san co
 * Moi buoc luu ngay, nguoi dung co the dung giua chung va lam tiep sau.
 */
@Service
public class OwnerProfileService {
    public static final String OTP_CHANGE_BANK = "CHANGE_BANK";

    private final OwnerProfileRepository ownerProfileRepository;
    private final UserRepository userRepository;
    private final OtpService otpService;
    private final NotificationService notificationService;

    public OwnerProfileService(OwnerProfileRepository ownerProfileRepository, UserRepository userRepository,
                               OtpService otpService, NotificationService notificationService) {
        this.ownerProfileRepository = ownerProfileRepository;
        this.userRepository = userRepository;
        this.otpService = otpService;
        this.notificationService = notificationService;
    }

    private User user(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
    }

    private static String clean(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ");
    }

    // ===================== BUOC 1 =====================
    @Transactional
    public OwnerProfileResponse saveShop(Long userId, ShopStepRequest req) {
        User user = user(userId);
        String shopName = clean(req.getShopName());
        String city = clean(req.getCity());
        String district = clean(req.getDistrict());
        String detail = clean(req.getAddressDetail());
        boolean pickup = !Boolean.FALSE.equals(req.getDeliveryPickup());
        boolean ship = Boolean.TRUE.equals(req.getDeliveryShip());

        if (shopName.length() < 2 || shopName.length() > 60) throw new BadRequestException("Tên gian hàng cần từ 2 đến 60 ký tự");
        if (city.isEmpty()) throw new BadRequestException("Vui lòng chọn thành phố");
        if (district.isEmpty()) throw new BadRequestException("Vui lòng nhập quận/huyện");
        if (detail.length() < 5) throw new BadRequestException("Vui lòng nhập địa chỉ chi tiết (số nhà, tên đường)");
        if (!pickup && !ship) throw new BadRequestException("Chọn ít nhất một hình thức giao nhận");

        OwnerProfile p = ownerProfileRepository.findByUser_Id(userId).orElseGet(OwnerProfile::new);
        p.setUser(user);
        p.setShopName(shopName);
        p.setCity(city);
        p.setDistrict(district);
        p.setAddressDetail(detail);
        p.setPickupAddress(detail + ", " + district + ", " + city); // cot cu, cac man hinh khac van dung
        p.setDeliveryPickup(pickup ? 1 : 0);
        p.setDeliveryShip(ship ? 1 : 0);
        p.setOnboardingStep(Math.max(1, p.getOnboardingStep() == null ? 0 : p.getOnboardingStep()));
        if ("verified".equals(user.getKycStatus()) && p.getVerifiedAt() == null) p.setVerifiedAt(LocalDateTime.now());
        OwnerProfile saved = ownerProfileRepository.save(p);

        // Vao duoc khu vuc chu do ngay tu buoc 1 (thanh tien do se nhac lam tiep)
        if (!user.isOwnerFlag()) {
            user.setIsOwner(1);
            userRepository.save(user);
        }
        return OwnerProfileResponse.from(saved);
    }

    // ===================== BUOC 2 =====================
    /** Gui OTP ve email truoc khi doi tai khoan nhan tien. */
    public void sendBankOtp(Long userId) {
        User user = user(userId);
        otpService.sendOtp(user.getEmail(), OTP_CHANGE_BANK);
    }

    @Transactional
    public OwnerProfileResponse saveBank(Long userId, BankStepRequest req) {
        User user = user(userId);
        OwnerProfile p = ownerProfileRepository.findByUser_Id(userId)
                .orElseThrow(() -> new BadRequestException("Vui lòng hoàn thành bước Thông tin gian hàng trước"));

        String bin = clean(req.getBankBin());
        String bankName = clean(req.getBankName());
        String accountNo = req.getAccountNo() == null ? "" : req.getAccountNo().replaceAll("[\\s.-]", "");
        String accountName = VietText.toBankName(req.getAccountName());

        if (!bin.matches("\\d{6}")) throw new BadRequestException("Vui lòng chọn ngân hàng trong danh sách");
        if (bankName.isEmpty()) throw new BadRequestException("Thiếu tên ngân hàng");
        if (!accountNo.matches("\\d{6,19}")) throw new BadRequestException("Số tài khoản chỉ gồm chữ số, dài 6–19 số");
        if (accountName.length() < 4 || accountName.length() > 50 || !accountName.contains(" "))
            throw new BadRequestException("Tên chủ tài khoản phải ghi đầy đủ họ tên, ví dụ NGUYEN THU HIEN");

        boolean hadBank = p.getBankAccountNo() != null && !p.getBankAccountNo().isBlank();
        boolean changed = !accountNo.equals(p.getBankAccountNo()) || !bin.equals(p.getBankBin())
                || !accountName.equals(p.getBankAccountName());
        if (hadBank && changed) {
            // Doi tai khoan nhan tien da co -> bat buoc OTP (chong bi chiem tai khoan roi doi so TK)
            if (req.getOtp() == null || req.getOtp().isBlank())
                throw new BadRequestException("Vui lòng nhập mã OTP đã gửi về email để đổi tài khoản nhận tiền");
            otpService.verify(user.getEmail(), OTP_CHANGE_BANK, req.getOtp());
        }

        p.setBankBin(bin);
        p.setBankName(bankName);
        p.setBankAccountNo(accountNo);
        p.setBankAccountName(accountName);
        p.setBankAccount(bankName + " — " + accountNo + " — " + accountName); // cot cu
        p.setOnboardingStep(Math.max(2, p.getOnboardingStep() == null ? 0 : p.getOnboardingStep()));
        OwnerProfile saved = ownerProfileRepository.save(p);

        if (hadBank && changed) {
            notificationService.notify(userId, "Tài khoản nhận tiền vừa được đổi sang " + bankName + " ****"
                    + accountNo.substring(Math.max(0, accountNo.length() - 4))
                    + ". Nếu không phải bạn, hãy đổi mật khẩu ngay.", "BANK_CHANGED");
        }
        return OwnerProfileResponse.from(saved);
    }

    // ===================== DOC / API CU =====================
    public OwnerProfileResponse getMyProfile(Long userId) {
        return OwnerProfileResponse.from(ownerProfileRepository.findByUser_Id(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bạn chưa đăng ký làm chủ đồ")));
    }

    /** API cu (khung 1 buoc). Giu lai de khong vo man hinh cu, nhung khong cho doi tai khoan nhan tien qua day. */
    @Transactional
    public OwnerProfileResponse becomeOwner(Long userId, OwnerProfileRequest req) {
        User user = user(userId);
        OwnerProfile profile = ownerProfileRepository.findByUser_Id(userId).orElseGet(OwnerProfile::new);
        profile.setUser(user);
        profile.setShopName(req.getShopName());
        profile.setPickupAddress(req.getPickupAddress());
        if (profile.getBankAccountNo() == null) profile.setBankAccount(req.getBankAccount());
        if (profile.getOnboardingStep() == null || profile.getOnboardingStep() < 2) profile.setOnboardingStep(2);
        if ("verified".equals(user.getKycStatus())) profile.setVerifiedAt(LocalDateTime.now());
        OwnerProfile saved = ownerProfileRepository.save(profile);
        user.setIsOwner(1);
        userRepository.save(user);
        return OwnerProfileResponse.from(saved);
    }

    @Transactional
    public OwnerProfileResponse updateMyProfile(Long userId, OwnerProfileRequest req) {
        OwnerProfile profile = ownerProfileRepository.findByUser_Id(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bạn chưa đăng ký làm chủ đồ"));
        if (req.getShopName() != null) profile.setShopName(req.getShopName());
        if (req.getPickupAddress() != null) profile.setPickupAddress(req.getPickupAddress());
        // Tai khoan nhan tien chi doi qua PUT /api/owner-profile/bank (co OTP)
        return OwnerProfileResponse.from(ownerProfileRepository.save(profile));
    }
}
