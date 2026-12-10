package backend.EventKit_main.dto.payout;

import backend.EventKit_main.entity.Payout;
import lombok.Data;

@Data
public class PayoutResponse {
    private String id;
    private Long ownerId;
    private String rentalId;
    private String itemTitle;
    private Long amount;
    private String status;
    private String releasedAt;
    private String expectedAt;
    /** Thoi diem admin da chuyen khoan that (null = chua chuyen) */
    private String transferredAt;
    /** true = da cong vao vi Muon.Cho (chu do tu rut), false = admin chuyen khoan truc tiep */
    private boolean inWallet;

    public static PayoutResponse from(Payout p) {
        PayoutResponse r = new PayoutResponse();
        r.setId(p.getId());
        r.setOwnerId(p.getOwner().getId());
        r.setRentalId(p.getRental().getId());
        r.setItemTitle(p.getRental().getItem().getTitle());
        r.setAmount(p.getAmount());
        r.setStatus(p.getStatus());
        r.setReleasedAt(p.getReleasedAt() != null ? p.getReleasedAt().toLocalDate().toString() : null);
        r.setExpectedAt(p.getExpectedAt() != null ? p.getExpectedAt().toString() : null);
        r.setTransferredAt(p.getTransferredAt() != null ? p.getTransferredAt().toLocalDate().toString() : null);
        r.setInWallet("Vào ví Mượn.Chợ".equals(p.getTransferNote()));
        return r;
    }
}
