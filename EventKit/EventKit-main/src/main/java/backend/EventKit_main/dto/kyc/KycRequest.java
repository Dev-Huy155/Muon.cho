package backend.EventKit_main.dto.kyc;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class KycRequest {
    @NotBlank(message = "Thiếu ảnh CCCD mặt trước")
    private String idFrontUrl;
    @NotBlank(message = "Thiếu ảnh CCCD mặt sau")
    private String idBackUrl;
    @NotBlank(message = "Thiếu ảnh selfie")
    private String selfieUrl;
}
