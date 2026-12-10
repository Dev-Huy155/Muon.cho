package backend.EventKit_main.dto.messaging;

import backend.EventKit_main.entity.MessageAttachment;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AttachmentResponse {
    private String id;
    private String url;
    private String contentType;
    private long size;

    public static AttachmentResponse from(MessageAttachment attachment) {
        Long messageId = attachment.getMessage().getId();
        Long conversationId = attachment.getConversation().getId();
        String url = "/api/conversations/" + conversationId + "/messages/"
                + messageId + "/attachments/" + attachment.getId();
        return new AttachmentResponse(attachment.getId(), url, attachment.getContentType(),
                attachment.getSizeBytes());
    }
}
