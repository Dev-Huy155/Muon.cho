package backend.EventKit_main.dto.payment;

import lombok.Data;
import java.util.Map;

/** Toan bo query param VNPay tra ve o trang return URL, FE gui nguyen len de backend xac minh chu ky. */
@Data
public class PaymentReturnRequest {
    private Map<String, String> params;
}
