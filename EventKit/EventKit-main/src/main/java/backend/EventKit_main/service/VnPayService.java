package backend.EventKit_main.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Tich hop VNPay (sandbox). Can dang ky tai khoan Merchant sandbox tai
 * https://sandbox.vnpayment.vn de lay vnp_TmnCode va vnp_HashSecret that,
 * dien vao application.properties (app.vnpay.tmn-code, app.vnpay.hash-secret).
 * Neu chua co, 2 gia tri placeholder duoi day se khien VNPay tra loi "giao dich khong hop le"
 * khi redirect that - nhung code van dung chuan, chi can thay secret la chay duoc ngay.
 */
@Service
public class VnPayService {

    @Value("${app.vnpay.tmn-code:DEMOV001}")
    private String tmnCode;
    @Value("${app.vnpay.hash-secret:DEMOSECRETKEYCHANGEIT}")
    private String hashSecret;
    @Value("${app.vnpay.pay-url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}")
    private String payUrl;

    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    /** Tao URL thanh toan VNPay cho 1 don thue. */
    public String createPaymentUrl(String rentalId, long amountVnd, String ipAddress, String returnUrl) {
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", tmnCode);
        params.put("vnp_Amount", String.valueOf(amountVnd * 100)); // VNPay yeu cau nhan 100
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", rentalId + "-" + System.currentTimeMillis());
        params.put("vnp_OrderInfo", "Thanh toan don thue " + rentalId);
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", returnUrl);
        params.put("vnp_IpAddr", ipAddress == null ? "127.0.0.1" : ipAddress);
        params.put("vnp_CreateDate", LocalDateTime.now().format(FMT));

        String query = buildQuery(params, true);
        String hashData = buildQuery(params, false);
        String secureHash = hmacSHA512(hashSecret, hashData);
        return payUrl + "?" + query + "&vnp_SecureHash=" + secureHash;
    }

    /** Xac minh chu ky khi VNPay redirect ve (hoac goi IPN). Tra ve true neu chu ky dung. */
    public boolean verifySignature(Map<String, String> allParams) {
        Map<String, String> params = new TreeMap<>(allParams);
        String receivedHash = params.remove("vnp_SecureHash");
        params.remove("vnp_SecureHashType");
        if (receivedHash == null) return false;
        String hashData = buildQuery(params, false);
        String calculated = hmacSHA512(hashSecret, hashData);
        return calculated.equalsIgnoreCase(receivedHash);
    }

    public boolean isSuccessCode(Map<String, String> params) {
        return "00".equals(params.get("vnp_ResponseCode"));
    }

    private String buildQuery(Map<String, String> params, boolean urlEncodeValue) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : params.entrySet()) {
            if (e.getValue() == null || e.getValue().isEmpty()) continue;
            if (sb.length() > 0) sb.append('&');
            sb.append(e.getKey()).append('=');
            sb.append(urlEncodeValue ? urlEncode(e.getValue()) : e.getValue());
        }
        return sb.toString();
    }

    private String urlEncode(String s) {
        try { return URLEncoder.encode(s, StandardCharsets.US_ASCII.toString()); }
        catch (Exception e) { return s; }
    }

    private String hmacSHA512(String key, String data) {
        try {
            Mac hmac = Mac.getInstance("HmacSHA512");
            hmac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            byte[] bytes = hmac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new RuntimeException("Lỗi tạo chữ ký VNPay: " + e.getMessage());
        }
    }
}
