package backend.EventKit_main.dto.admin;

import lombok.Data;

@Data
public class KycDecisionRequest {
    private String status;
    private String reason;
}
