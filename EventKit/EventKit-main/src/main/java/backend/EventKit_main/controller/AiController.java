package backend.EventKit_main.controller;

import backend.EventKit_main.dto.ai.AiChatRequest;
import backend.EventKit_main.dto.ai.AiChatResponse;
import backend.EventKit_main.service.AiChatService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
public class AiController {
    private final AiChatService aiChatService;
    public AiController(AiChatService aiChatService) { this.aiChatService = aiChatService; }

    @PostMapping("/chat")
    public ResponseEntity<AiChatResponse> chat(@RequestBody AiChatRequest req) {
        return ResponseEntity.ok(new AiChatResponse(aiChatService.chat(req)));
    }
}
