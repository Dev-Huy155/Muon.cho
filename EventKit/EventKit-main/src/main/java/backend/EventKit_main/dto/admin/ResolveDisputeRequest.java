package backend.EventKit_main.dto.admin;

import lombok.Data;

@Data
public class ResolveDisputeRequest {
    private Integer renterRefundPct;
    private String resolution;
}
