package backend.EventKit_main.dto.kyc;

import backend.EventKit_main.entity.KycApplication;
import lombok.Data;

@Data
public class KycResponse {
    private Long userId;
    private String userName;
    private String userEmail;
    private String submittedAt;
    private String status;
    private String rejectedReason;
    private String idFrontUrl;
    private String idBackUrl;
    private String selfieUrl;

    public static KycResponse from(KycApplication k) {
        KycResponse r = new KycResponse();
        r.setUserId(k.getUser().getId());
        r.setUserName(k.getUser().getFullName());
        r.setUserEmail(k.getUser().getEmail());
        r.setSubmittedAt(k.getSubmittedAt() != null ? k.getSubmittedAt().toLocalDate().toString() : null);
        r.setStatus(k.getStatus());
        r.setRejectedReason(k.getRejectedReason());
        r.setIdFrontUrl(k.getIdFrontUrl());
        r.setIdBackUrl(k.getIdBackUrl());
        r.setSelfieUrl(k.getSelfieUrl());
        return r;
    }
}
