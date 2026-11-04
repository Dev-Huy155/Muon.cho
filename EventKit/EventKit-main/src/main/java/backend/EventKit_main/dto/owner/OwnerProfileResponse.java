package backend.EventKit_main.dto.owner;

import backend.EventKit_main.entity.OwnerProfile;
import lombok.Data;

@Data
public class OwnerProfileResponse {
    private Long userId;
    private String shopName;
    private String pickupAddress;
    private String bankAccount;
    private String verifiedAt;

    public static OwnerProfileResponse from(OwnerProfile p) {
        OwnerProfileResponse r = new OwnerProfileResponse();
        r.setUserId(p.getUser().getId());
        r.setShopName(p.getShopName());
        r.setPickupAddress(p.getPickupAddress());
        r.setBankAccount(p.getBankAccount());
        r.setVerifiedAt(p.getVerifiedAt() != null ? p.getVerifiedAt().toLocalDate().toString() : null);
        return r;
    }
}
