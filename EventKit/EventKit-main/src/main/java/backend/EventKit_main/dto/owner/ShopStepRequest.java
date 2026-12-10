package backend.EventKit_main.dto.owner;

import lombok.Data;

/** Buoc 1 - thong tin gian hang */
@Data
public class ShopStepRequest {
    private String shopName;
    private String city;
    private String district;
    private String addressDetail;
    private Boolean deliveryPickup;
    private Boolean deliveryShip;
}
