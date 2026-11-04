package backend.EventKit_main.dto.notification;

import backend.EventKit_main.entity.Notification;
import lombok.Data;

@Data
public class NotificationResponse {
    private Long id;
    private String message;
    private String type;
    private boolean isRead;
    private String createdAt;

    public static NotificationResponse from(Notification n) {
        NotificationResponse r = new NotificationResponse();
        r.setId(n.getId());
        r.setMessage(n.getMessage());
        r.setType(n.getType());
        r.setRead(n.getIsRead() != null && n.getIsRead() == 1);
        r.setCreatedAt(n.getCreatedAt().toString());
        return r;
    }
}
