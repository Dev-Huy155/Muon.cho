package backend.EventKit_main.dto.rental;

import backend.EventKit_main.entity.Rental;
import lombok.Data;

@Data
public class RentalResponse {
    private String id;
    private Long itemId;
    private String itemTitle;
    private String itemImg;
    private Long renterId;
    private String renterName;
    private Long ownerId;
    private String ownerName;
    private String startDate;
    private String endDate;
    private Integer days;
    private Long rentalFee;
    private Long deposit;
    private Long serviceFee;
    private Long total;
    private String paymentMethod;
    private String paymentStatus;
    private String status;
    private String eventType;
    private String city;
    private String recipientName;
    private String recipientPhone;
    private String recipientAddress;
    private String deliveryMethod;
    private Long deliveryFee;
    private String recipientDistrict;
    private String createdAt;
    private String escrowReleasedAt;
    private Boolean hasDispute;
    private String incidentReport;
    private String paymentUrl; // chi co gia tri ngay sau khi tao don (de FE redirect sang VNPay)
    // ---- Phan loai + so luong ----
    private Long variantId;
    /** null khi san pham mot loai */
    private String variantName;
    private Integer quantity;
    /** Nhom thanh toan khi dat nhieu mon cung luc */
    private String paymentGroupId;
    /** held | claimed | disputed | released | partially_deducted | forfeited */
    private String depositStatus;
    private String returnedAt;
    // ---- Huy don ----
    /** renter_cancel | late_cancel | owner_reject | no_show | payment_timeout ... */
    private String cancelReason;
    /** Ly do nguoi dung chon / ghi them */
    private String cancelNote;
    private Long cancelFee;
    private String cancelledAt;
    /** "renter" | "owner" | "system" */
    private String cancelledBy;

    public static RentalResponse from(Rental r) {
        RentalResponse x = new RentalResponse();
        x.setId(r.getId());
        x.setVariantId(r.getVariant() != null ? r.getVariant().getId() : null);
        x.setVariantName(r.getVariantName());
        x.setQuantity(r.getQuantity() != null ? r.getQuantity() : 1);
        x.setPaymentGroupId(r.getPaymentGroupId());
        x.setDepositStatus(r.getDepositStatus());
        x.setReturnedAt(r.getReturnedAt() != null ? r.getReturnedAt().toString() : null);
        x.setCancelReason(r.getCancelReason());
        x.setCancelNote(r.getCancelNote());
        x.setCancelFee(r.getCancelFee());
        x.setCancelledAt(r.getCancelledAt() != null ? r.getCancelledAt().toString() : null);
        x.setCancelledBy(r.getCancelledBy() == null ? ("cancelled".equals(r.getStatus()) ? "system" : null)
                : r.getCancelledBy().equals(r.getRenter().getId()) ? "renter" : "owner");
        x.setItemId(r.getItem().getId());
        x.setItemTitle(r.getItem().getTitle());
        x.setItemImg(r.getItem().getImages().isEmpty() ? "" : r.getItem().getImages().get(0).getImageUrl());
        x.setRenterId(r.getRenter().getId());
        x.setRenterName(r.getRenter().getFullName());
        x.setOwnerId(r.getItem().getOwner().getId());
        x.setOwnerName(r.getItem().getOwner().getFullName());
        x.setStartDate(r.getStartDate().toString());
        x.setEndDate(r.getEndDate().toString());
        x.setDays(r.getDays());
        x.setRentalFee(r.getRentalFee());
        x.setDeposit(r.getDeposit());
        x.setServiceFee(r.getServiceFee());
        x.setTotal(r.getTotalPrice());
        x.setPaymentMethod(r.getPaymentMethod());
        x.setPaymentStatus(r.getPaymentStatus());
        x.setStatus(r.getStatus());
        x.setEventType(r.getEventType());
        x.setCity(r.getCity());
        x.setRecipientName(r.getRecipientName());
        x.setRecipientPhone(r.getRecipientPhone());
        x.setRecipientAddress(r.getRecipientAddress());
        x.setDeliveryMethod(r.getDeliveryMethod() != null ? r.getDeliveryMethod() : "pickup");
        x.setDeliveryFee(r.getDeliveryFee() != null ? r.getDeliveryFee() : 0L);
        x.setRecipientDistrict(r.getRecipientDistrict());
        x.setCreatedAt(r.getCreatedAt() != null ? r.getCreatedAt().toLocalDate().toString() : null);
        x.setEscrowReleasedAt(r.getEscrowReleasedAt() != null ? r.getEscrowReleasedAt().toLocalDate().toString() : null);
        x.setHasDispute(r.getHasDispute() != null && r.getHasDispute() == 1);
        x.setIncidentReport(r.getIncidentReport());
        return x;
    }
}