package backend.EventKit_main.dto.owner;

import backend.EventKit_main.entity.OwnerProfile;
import lombok.Data;

@Data
public class OwnerProfileResponse {
    private Long userId;
    private String shopName;
    private String pickupAddress;
    /** Chuoi gop cu "Ngan hang - so TK - ten" (giu cho man hinh cu) */
    private String bankAccount;
    private String verifiedAt;

    private String city;
    private String district;
    private String addressDetail;
    private boolean deliveryPickup;
    private boolean deliveryShip;

    private String bankBin;
    private String bankName;
    /** Chi tra 4 so cuoi cho an toan, vd ******1234 */
    private String bankAccountNoMasked;
    private String bankAccountName;
    private boolean hasBank;

    private int onboardingStep;
    private String kycStatus;
    /** Ten chu tai khoan co trung ten nguoi dung khong (de nhac sua som) */
    private boolean bankNameMatchesUser;

    public static OwnerProfileResponse from(OwnerProfile p) {
        OwnerProfileResponse r = new OwnerProfileResponse();
        r.setUserId(p.getUser().getId());
        r.setShopName(p.getShopName());
        r.setPickupAddress(p.getPickupAddress());
        r.setBankAccount(p.getBankAccount());
        r.setVerifiedAt(p.getVerifiedAt() != null ? p.getVerifiedAt().toLocalDate().toString() : null);
        r.setCity(p.getCity());
        r.setDistrict(p.getDistrict());
        r.setAddressDetail(p.getAddressDetail());
        r.setDeliveryPickup(p.getDeliveryPickup() == null || p.getDeliveryPickup() == 1);
        r.setDeliveryShip(p.getDeliveryShip() != null && p.getDeliveryShip() == 1);
        r.setBankBin(p.getBankBin());
        r.setBankName(p.getBankName());
        String no = p.getBankAccountNo();
        r.setHasBank(no != null && !no.isBlank());
        if (r.isHasBank()) {
            r.setBankAccountNoMasked(no.length() <= 4 ? no : "*".repeat(no.length() - 4) + no.substring(no.length() - 4));
        }
        r.setBankAccountName(p.getBankAccountName());
        r.setOnboardingStep(p.getOnboardingStep() == null ? (p.getBankAccount() != null ? 2 : 0) : p.getOnboardingStep());
        r.setKycStatus(p.getUser().getKycStatus());
        r.setBankNameMatchesUser(!r.isHasBank()
                || VietText.toBankName(p.getUser().getFullName()).equals(p.getBankAccountName()));
        return r;
    }
}
