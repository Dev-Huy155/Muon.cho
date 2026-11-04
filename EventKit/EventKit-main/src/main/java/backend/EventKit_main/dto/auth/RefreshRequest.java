package backend.EventKit_main.dto.auth;

import lombok.Data;

@Data
public class RefreshRequest {
    private String refreshToken;
}
