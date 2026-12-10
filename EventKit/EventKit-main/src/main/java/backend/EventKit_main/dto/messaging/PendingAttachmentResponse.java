package backend.EventKit_main.dto.messaging;

import backend.EventKit_main.entity.MessageAttachment;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PendingAttachmentResponse {
    private String id;
    private String contentType;
    private long size;

    public static PendingAttachmentResponse from(MessageAttachment attachment) {
        return new PendingAttachmentResponse(attachment.getId(), attachment.getContentType(),
                attachment.getSizeBytes());
    }
}
