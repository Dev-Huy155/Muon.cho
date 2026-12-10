package backend.EventKit_main.dto.messaging;

import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class SendMessageWithAttachmentsRequest {
    private String content;

    @Size(max = 5, message = "Mỗi tin nhắn chỉ được gửi tối đa 5 ảnh")
    private List<String> attachmentIds;
}
