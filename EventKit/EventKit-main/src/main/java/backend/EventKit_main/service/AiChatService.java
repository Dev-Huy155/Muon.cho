package backend.EventKit_main.service;

import backend.EventKit_main.dto.ai.AiChatRequest;
import backend.EventKit_main.exception.BadRequestException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.List;

/**
 * Goi Claude API (Anthropic) de tra loi tro ly AI cua EventKit.
 * Can dien app.ai.api-key trong application.properties (tao tai https://console.anthropic.com/).
 * Neu chua co key, API nay tra loi 400 voi thong bao ro rang thay vi crash im lang -
 * frontend nen bat loi nay va fallback ve getAIReply() rule-based cu lam phuong an du phong.
 */
@Service
public class AiChatService {

    private static final String API_URL = "https://api.anthropic.com/v1/messages";
    private static final String SYSTEM_PROMPT =
            "Bạn là trợ lý ảo của EventKit - nền tảng cho thuê đồ dùng sự kiện (váy, máy ảnh, "
            + "đồ cắm trại, âm thanh...). Trả lời ngắn gọn, thân thiện, bằng tiếng Việt, giúp người dùng "
            + "tìm sản phẩm phù hợp, giải thích quy trình đặt thuê/đặt cọc/hoàn tiền, và chính sách KYC.";

    private final RestTemplate restTemplate;
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${app.ai.api-key:}")
    private String apiKey;

    @Value("${app.ai.model:claude-3-5-haiku-20241022}")
    private String model;

    public AiChatService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public String chat(AiChatRequest req) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new BadRequestException("Chưa cấu hình app.ai.api-key trong application.properties — vào https://console.anthropic.com để lấy API key.");
        }
        if (req.getMessage() == null || req.getMessage().isBlank()) {
            throw new BadRequestException("Nội dung câu hỏi không được để trống");
        }

        ObjectNode body = mapper.createObjectNode();
        body.put("model", model);
        body.put("max_tokens", 500);
        body.put("system", SYSTEM_PROMPT);

        ArrayNode messages = mapper.createArrayNode();
        List<AiChatRequest.ChatTurn> history = req.getHistory();
        if (history != null) {
            int from = Math.max(0, history.size() - 10);
            for (AiChatRequest.ChatTurn turn : history.subList(from, history.size())) {
                ObjectNode m = mapper.createObjectNode();
                m.put("role", "assistant".equals(turn.getRole()) ? "assistant" : "user");
                m.put("content", turn.getContent());
                messages.add(m);
            }
        }
        ObjectNode userMsg = mapper.createObjectNode();
        userMsg.put("role", "user");
        userMsg.put("content", req.getMessage());
        messages.add(userMsg);
        body.set("messages", messages);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-api-key", apiKey);
        headers.set("anthropic-version", "2023-06-01");

        try {
            JsonNode resp = restTemplate.postForObject(API_URL, new HttpEntity<>(body.toString(), headers), JsonNode.class);
            if (resp == null || !resp.has("content") || resp.get("content").isEmpty()) {
                throw new BadRequestException("AI không trả về nội dung, vui lòng thử lại");
            }
            return resp.get("content").get(0).get("text").asText();
        } catch (RestClientException e) {
            throw new BadRequestException("Không gọi được Claude API: " + e.getMessage());
        }
    }
}
