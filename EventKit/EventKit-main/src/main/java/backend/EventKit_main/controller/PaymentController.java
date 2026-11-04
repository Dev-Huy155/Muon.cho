package backend.EventKit_main.controller;

import backend.EventKit_main.dto.payment.PaymentResultResponse;
import backend.EventKit_main.service.RentalService;
import backend.EventKit_main.service.VnPayService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * 2 endpoint nay PUBLIC (xem SecurityConfig) vi VNPay goi truc tiep tu server cua ho,
 * khong gui kem JWT cua EventKit duoc. Bao mat dua vao chu ky HMAC-SHA512 (verifySignature).
 */
@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final VnPayService vnPayService;
    private final RentalService rentalService;

    public PaymentController(VnPayService vnPayService, RentalService rentalService) {
        this.vnPayService = vnPayService;
        this.rentalService = rentalService;
    }

    /** FE redirect nguoi dung ve day sau khi thanh toan VNPay xong (hoac goi API nay voi query param nhan duoc). */
    @GetMapping("/vnpay-return")
    public ResponseEntity<PaymentResultResponse> vnpayReturn(HttpServletRequest request) {
        Map<String, String> params = extractParams(request);
        String rentalId = extractRentalId(params.get("vnp_TxnRef"));

        if (!vnPayService.verifySignature(params)) {
            return ResponseEntity.ok(new PaymentResultResponse(false, rentalId, "Chữ ký không hợp lệ, có thể dữ liệu đã bị thay đổi"));
        }
        if (vnPayService.isSuccessCode(params)) {
            rentalService.confirmPaymentSuccess(rentalId);
            return ResponseEntity.ok(new PaymentResultResponse(true, rentalId, "Thanh toán thành công"));
        } else {
            rentalService.confirmPaymentFailed(rentalId);
            return ResponseEntity.ok(new PaymentResultResponse(false, rentalId, "Thanh toán thất bại hoặc bị hủy"));
        }
    }

    /** VNPay IPN (Instant Payment Notification) - server VNPay goi thang vao day, doc lap voi return URL cua trinh duyet. */
    @GetMapping("/vnpay-ipn")
    public ResponseEntity<Map<String, Object>> vnpayIpn(HttpServletRequest request) {
        Map<String, String> params = extractParams(request);
        String rentalId = extractRentalId(params.get("vnp_TxnRef"));
        Map<String, Object> resp = new HashMap<>();

        if (!vnPayService.verifySignature(params)) {
            resp.put("RspCode", "97"); resp.put("Message", "Invalid signature");
            return ResponseEntity.ok(resp);
        }
        if (vnPayService.isSuccessCode(params)) rentalService.confirmPaymentSuccess(rentalId);
        else rentalService.confirmPaymentFailed(rentalId);

        resp.put("RspCode", "00"); resp.put("Message", "Confirm Success");
        return ResponseEntity.ok(resp);
    }

    private Map<String, String> extractParams(HttpServletRequest request) {
        Map<String, String> params = new HashMap<>();
        request.getParameterMap().forEach((k, v) -> params.put(k, v.length > 0 ? v[0] : ""));
        return params;
    }

    /** vnp_TxnRef co dang "R-XXXXXXXX-<timestamp>" - cat lay dung phan rentalId. */
    private String extractRentalId(String txnRef) {
        if (txnRef == null) return null;
        int lastDash = txnRef.lastIndexOf('-');
        return lastDash > 0 ? txnRef.substring(0, lastDash) : txnRef;
    }
}
