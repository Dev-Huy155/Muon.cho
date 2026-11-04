package backend.EventKit_main.dto.payment;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class PaymentResultResponse {
    private boolean success;
    private String rentalId;
    private String message;
}
