package backend.EventKit_main.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class OtpSendRequest {
    @NotBlank @Email
    private String email;
    private String purpose = "REGISTER"; // REGISTER | RESET_PASSWORD
}
