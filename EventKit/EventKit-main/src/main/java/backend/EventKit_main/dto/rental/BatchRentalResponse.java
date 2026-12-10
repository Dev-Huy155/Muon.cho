package backend.EventKit_main.dto.rental;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class BatchRentalResponse {
    /** Ma nhom thanh toan, dang "G-XXXXXXXX" (dung lam ma QR / VNPay TxnRef) */
    private String groupId;
    /** Tong so tien phai tra cho ca nhom */
    private long total;
    private List<RentalResponse> rentals;
    /** Chi co khi thanh toan VNPay */
    private String paymentUrl;
}
