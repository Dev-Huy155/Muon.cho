package backend.EventKit_main.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class VerifyOtpRequest {
    @NotBlank @Email
    private String email;
    @NotBlank
    private String otp;
    private String purpose = "RESET_PASSWORD"; // REGISTER | RESET_PASSWORD
}
