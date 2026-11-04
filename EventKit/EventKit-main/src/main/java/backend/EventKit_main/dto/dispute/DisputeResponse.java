package backend.EventKit_main.dto.dispute;

import backend.EventKit_main.entity.Dispute;
import lombok.Data;

@Data
public class DisputeResponse {
    private String id;
    private String rentalId;
    private String itemTitle;
    private String renterName;
    private String ownerName;
    private String description;
    private String status;
    private Long depositAmount;
    private Integer renterRefundPct;
    private Integer ownerKeepPct;
    private String createdAt;
    private String resolvedAt;
    private String resolution;

    public static DisputeResponse from(Dispute d) {
        DisputeResponse r = new DisputeResponse();
        r.setId(d.getId());
        r.setRentalId(d.getRental().getId());
        r.setItemTitle(d.getRental().getItem().getTitle());
        r.setRenterName(d.getRental().getRenter().getFullName());
        r.setOwnerName(d.getRental().getItem().getOwner().getFullName());
        r.setDescription(d.getDescription());
        r.setStatus(d.getStatus());
        r.setDepositAmount(d.getDepositAmount());
        r.setRenterRefundPct(d.getRenterRefundPct());
        r.setOwnerKeepPct(d.getOwnerKeepPct());
        r.setCreatedAt(d.getCreatedAt() != null ? d.getCreatedAt().toLocalDate().toString() : null);
        r.setResolvedAt(d.getResolvedAt() != null ? d.getResolvedAt().toLocalDate().toString() : null);
        r.setResolution(d.getResolution());
        return r;
    }
}
