package backend.EventKit_main.dto.owner;

import lombok.Data;

@Data
public class OwnerProfileRequest {
    private String shopName;
    private String pickupAddress;
    private String bankAccount;
}
