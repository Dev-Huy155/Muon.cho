package backend.EventKit_main.dto.rental;

import lombok.Data;
import java.time.LocalDate;

@Data
public class RentalRequest {
    private Long itemId;
    private LocalDate startDate;
    private LocalDate endDate;
    private String paymentMethod;  // atm, intl, momo, zalopay, vnpay, bank
    private String eventType;
    // "http://localhost:5173/payment-result" - FE truyen URL se redirect ve sau khi thanh toan VNPay xong
    private String returnUrl;
}
