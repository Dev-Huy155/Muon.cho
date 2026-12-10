package backend.EventKit_main.dto.rental;

import java.time.LocalDate;
import java.util.List;

import lombok.Data;

/**
 * Dat nhieu mon trong gio cung luc, thanh toan mot lan.
 * Moi dong tao mot don rieng (moi chu do mot don), tat ca chung mot PAYMENT_GROUP_ID.
 */
@Data
public class BatchRentalRequest {
    private List<Line> lines;
    private String paymentMethod;
    private String eventType;
    private String recipientName;
    private String recipientPhone;
    private String recipientAddress;
    /** pickup | delivery: delivery chi ap dung cho mon co nhan giao, mon con lai la tu den lay */
    private String deliveryMethod;
    private String recipientDistrict;
    private String returnUrl;

    @Data
    public static class Line {
        private Long itemId;
        private Long variantId;
        private Integer quantity;
        private LocalDate startDate;
        private LocalDate endDate;
    }
}
