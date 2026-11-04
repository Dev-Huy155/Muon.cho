package backend.EventKit_main.dto.messaging;

import backend.EventKit_main.entity.Conversation;
import lombok.Data;

@Data
public class ConversationResponse {
    private Long id;
    private Long itemId;
    private String itemTitle;
    private String itemImage;
    private Long renterId;
    private String renterName;
    private Long ownerId;
    private String ownerName;
    private Long otherUserId;
    private String otherUserName;
    private String lastMessageAt;
    private String lastMessagePreview;
    private long unreadCount;

    public static ConversationResponse from(Conversation c, Long currentUserId, String preview, long unread) {
        ConversationResponse r = new ConversationResponse();
        r.setId(c.getId());
        r.setItemId(c.getItem().getId());
        r.setItemTitle(c.getItem().getTitle());
        r.setItemImage(c.getItem().getImages().isEmpty() ? "" : c.getItem().getImages().get(0).getImageUrl());
        r.setRenterId(c.getRenter().getId());
        r.setRenterName(c.getRenter().getFullName());
        r.setOwnerId(c.getOwner().getId());
        r.setOwnerName(c.getOwner().getFullName());
        boolean iAmRenter = c.getRenter().getId().equals(currentUserId);
        r.setOtherUserId(iAmRenter ? c.getOwner().getId() : c.getRenter().getId());
        r.setOtherUserName(iAmRenter ? c.getOwner().getFullName() : c.getRenter().getFullName());
        r.setLastMessageAt(c.getLastMessageAt() != null ? c.getLastMessageAt().toString() : null);
        r.setLastMessagePreview(preview);
        r.setUnreadCount(unread);
        return r;
    }
}
