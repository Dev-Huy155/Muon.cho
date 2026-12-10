package backend.EventKit_main.dto.messaging;

import backend.EventKit_main.entity.Message;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

import java.util.List;

@Data
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public class MessageResponse {
    private Long id;
    private Long conversationId;
    private Long senderId;
    private String senderName;
    private String content;
    private boolean read;
    private String createdAt;
    private List<AttachmentResponse> attachments;

    public static MessageResponse from(Message m) {
        MessageResponse r = new MessageResponse();
        r.setId(m.getId());
        r.setConversationId(m.getConversation().getId());
        r.setSenderId(m.getSender().getId());
        r.setSenderName(m.getSender().getFullName());
        r.setContent(m.getContent());
        r.setRead(m.getIsRead() != null && m.getIsRead() == 1);
        r.setCreatedAt(m.getCreatedAt().toString());
        return r;
    }
}
