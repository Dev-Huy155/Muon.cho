package backend.EventKit_main.dto.auth;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SocialLoginRequest {
    /** Google: access_token tu popup OAuth. Facebook: accessToken tu FB.login(). */
    @NotBlank(message = "Thiếu token đăng nhập")
    private String accessToken;
}
