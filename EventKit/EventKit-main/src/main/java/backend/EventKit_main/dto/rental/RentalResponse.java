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
    private String createdAt;
    private String escrowReleasedAt;
    private Boolean hasDispute;
    private String incidentReport;
    private String paymentUrl; // chi co gia tri ngay sau khi tao don (de FE redirect sang VNPay)

    public static RentalResponse from(Rental r) {
        RentalResponse x = new RentalResponse();
        x.setId(r.getId());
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
        x.setCreatedAt(r.getCreatedAt() != null ? r.getCreatedAt().toLocalDate().toString() : null);
        x.setEscrowReleasedAt(r.getEscrowReleasedAt() != null ? r.getEscrowReleasedAt().toLocalDate().toString() : null);
        x.setHasDispute(r.getHasDispute() != null && r.getHasDispute() == 1);
        x.setIncidentReport(r.getIncidentReport());
        return x;
    }
}
