package backend.EventKit_main.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.dto.ai.AiChatRequest;
import backend.EventKit_main.dto.ai.AiChatResponse;
import backend.EventKit_main.service.AiChatService;

@RestController
@RequestMapping("/api/ai")
public class AiController {
	private final AiChatService aiChatService;

	public AiController(AiChatService aiChatService) {
		this.aiChatService = aiChatService;
	}

	/**
	 * Kiem tra nhanh tren trinh duyet: GET /api/ai/status -> da co khoa chua, dung
	 * model nao GET /api/ai/status?test=1 -> goi thu Gemini, bao OK hoac loi cu the
	 */
	@GetMapping("/status")
	public ResponseEntity<Map<String, Object>> status(@RequestParam(defaultValue = "false") boolean test) {
		return ResponseEntity.ok(aiChatService.status(test));
	}

	@PostMapping("/chat")
	public ResponseEntity<AiChatResponse> chat(@RequestBody AiChatRequest req) {
		return ResponseEntity.ok(aiChatService.reply(req));
	}
}