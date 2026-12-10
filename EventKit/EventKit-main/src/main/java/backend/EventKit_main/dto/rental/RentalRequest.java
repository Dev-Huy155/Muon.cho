package backend.EventKit_main.dto.rental;

import lombok.Data;
import java.time.LocalDate;

@Data
public class RentalRequest {
    private Long itemId;
    /** Phan loai (size/mau). Bo trong khi san pham chi co mot loai */
    private Long variantId;
    /** So cai thue, mac dinh = so luong toi thieu cua san pham */
    private Integer quantity;
    private LocalDate startDate;
    private LocalDate endDate;
    private String paymentMethod;  // atm, intl, momo, zalopay, vnpay, bank
    private String eventType;
    private String recipientName;
    private String recipientPhone;
    private String recipientAddress;
    private String deliveryMethod;     // pickup | delivery (mac dinh pickup)
    private String recipientDistrict;  // quan/huyen nhan do, bat buoc khi delivery
    // "http://localhost:5173/payment-result" - FE truyen URL se redirect ve sau khi thanh toan VNPay xong
    private String returnUrl;
}