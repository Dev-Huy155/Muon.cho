package backend.EventKit_main.dto.ai;

import lombok.Data;
import java.util.List;

@Data
public class AiChatRequest {
    private String message;
    /** Lich su hoi thoai gan nhat (toi da ~10 tin) de AI tra loi co ngu canh, tuy chon. */
    private List<ChatTurn> history;

    @Data
    public static class ChatTurn {
        private String role; // "user" | "assistant"
        private String content;
    }
}
