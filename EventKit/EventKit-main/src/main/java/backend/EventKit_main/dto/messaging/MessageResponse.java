package backend.EventKit_main.dto.messaging;

import backend.EventKit_main.entity.Message;
import lombok.Data;

@Data
public class MessageResponse {
    private Long id;
    private Long conversationId;
    private Long senderId;
    private String senderName;
    private String content;
    private boolean read;
    private String createdAt;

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
