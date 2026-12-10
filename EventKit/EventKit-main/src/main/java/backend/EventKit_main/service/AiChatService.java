package backend.EventKit_main.service;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import backend.EventKit_main.dto.ai.AiChatRequest;
import backend.EventKit_main.dto.ai.AiChatResponse;
import backend.EventKit_main.exception.BadRequestException;

/**
 * Goi Gemini API (Google AI Studio) de tra loi tro ly AI cua EventKit.
 *
 * - Thu lan luot: app.ai.model (model chinh) -> cac model trong app.ai.models
 * (du phong). - Moi model thu lai toi da MAX_ATTEMPTS_PER_MODEL lan khi gap
 * 503/429/5xx/timeout. - Model khong ton tai (404) -> bo qua, chuyen model tiep
 * theo. - Loi key/request (400/401/403) -> dung ngay, khong thu model khac. -
 * Chi tiet loi chi ghi vao log server, client chi nhan thong bao ngan gon.
 */
@Service
public class AiChatService {

	private static final Logger log = LoggerFactory.getLogger(AiChatService.class);

	private static final String API_BASE = "https://generativelanguage.googleapis.com/v1beta/models/";
	private static final String SYSTEM_PROMPT = "Bạn là trợ lý ảo của EventKit - nền tảng cho thuê đồ dùng sự kiện (váy, máy ảnh, "
			+ "đồ cắm trại, âm thanh...). Trả lời ngắn gọn, thân thiện, bằng tiếng Việt, giúp người dùng "
			+ "tìm sản phẩm phù hợp, giải thích quy trình đặt thuê/đặt cọc/hoàn tiền, và chính sách KYC.";

	private static final int MAX_ATTEMPTS_PER_MODEL = 2;
	/**
	 * Model Gemini 3 co buoc "suy nghi" dung chung han muc token voi cau tra loi:
	 * de du cho ca hai.
	 */
	private static final int MAX_OUTPUT_TOKENS = 2048;
	private static final int MAX_MESSAGE_LENGTH = 1000;
	/** Anh gui kem toi da ~5 MB (chuoi base64 dai hon file goc ~4/3). */
	private static final int MAX_IMAGE_BASE64 = 7_000_000;
	private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
	private static final int MAX_SUGGESTED_ITEMS = 4;
	/** The AI them vao cuoi cau tra loi: [[SP: 12, 34]] */
	private static final Pattern ITEM_TAG = Pattern.compile("\\[\\[\\s*SP\\s*:([^\\]]*)\\]\\]",
			Pattern.CASE_INSENSITIVE);
	private static final String CATALOG_RULES = "\n\nDANH SÁCH SẢN PHẨM ĐANG CHO THUÊ (mã | tên | danh mục | thành phố | giá):\n%s\n"
			+ "QUY TẮC GỢI Ý SẢN PHẨM:\n" + "- Chỉ gợi ý sản phẩm có trong danh sách trên, không bịa thêm.\n"
			+ "- Khi người dùng muốn xem, tìm hoặc thuê đồ, chọn tối đa 4 món phù hợp nhất, nhắc tên món trong câu trả lời "
			+ "và thêm ở CUỐI câu trả lời đúng một dòng dạng [[SP: mã1, mã2]] (chỉ ghi số mã).\n"
			+ "- Nếu người dùng gửi ảnh: mô tả ngắn món đồ trong ảnh, rồi gợi ý các món tương tự trong danh sách.\n"
			+ "- Nếu không có món phù hợp, nói rõ là hiện chưa có và không thêm dòng [[SP: ...]].";
	private static final long BACKOFF_MS = 800;

	// Frontend nhan dien chu "quá tải" de hien cau "Tro ly AI dang ban..."
	private static final String MSG_BUSY = "Trợ lý AI đang quá tải, vui lòng thử lại sau ít phút.";
	private static final String MSG_CONFIG = "Trợ lý AI tạm thời không khả dụng (lỗi cấu hình), vui lòng liên hệ quản trị viên.";

	private final RestTemplate restTemplate;
	private final AiCatalog catalog;
	private final SettingsService settingsService;
	private final ObjectMapper mapper = new ObjectMapper();

	@Value("${app.ai.api-key:}")
	private String apiKey;

	@Value("${app.ai.model:gemini-3.1-flash-lite}")
	private String model;

	@Value("${app.ai.models:gemini-2.5-flash,gemini-3.5-flash-lite}")
	private String models;

	public AiChatService(RestTemplate restTemplate, AiCatalog catalog, SettingsService settingsService) {
		this.restTemplate = restTemplate;
		this.catalog = catalog;
		this.settingsService = settingsService;
	}

	/** Ghi ra log ngay khi app khoi dong: da co khoa API chua, dung model nao. */
	@EventListener(ApplicationReadyEvent.class)
	public void logConfig() {
		if (!isConfigured()) {
			log.error("[AI] CHUA CO KHOA GEMINI: them GEMINI_API_KEY=... vao file .env roi khoi dong lai backend. "
					+ "Tro ly AI se khong tra loi duoc.");
		} else {
			log.info("[AI] Da co khoa Gemini ({}), thu lan luot cac model: {}", maskKey(), modelCandidates());
		}
	}

	/** Ket qua 1 lan goi Gemini: model da tra loi + noi dung. */
	private record Answer(String model, String text, List<Long> itemIds) {
	}

	/**
	 * Thong tin cau hinh (khong lo khoa) cho GET /api/ai/status. Neu test=true: goi
	 * thu Gemini voi 1 cau ngan va bao ket qua / loi cu the.
	 */
	public Map<String, Object> status(boolean test) {
		Map<String, Object> m = new LinkedHashMap<>();
		m.put("configured", isConfigured());
		m.put("keyPrefix", isConfigured() ? maskKey() : null);
		m.put("models", modelCandidates());
		if (test && isConfigured()) {
			AiChatRequest req = new AiChatRequest();
			req.setMessage("Chào bạn, trả lời đúng một câu ngắn.");
			try {
				Answer a = ask(req);
				m.put("test", "OK");
				m.put("modelUsed", a.model());
				m.put("reply", a.text().length() > 200 ? a.text().substring(0, 200) + "..." : a.text());
			} catch (BadRequestException e) {
				m.put("test", "LOI");
				m.put("error", e.getMessage());
				m.put("lastGeminiError", lastError);
			}
		}
		return m;
	}

	/**
	 * Loi gan nhat Gemini tra ve (da rut gon, khong chua khoa) de hien o
	 * /status?test=1.
	 */
	private volatile String lastError;

	private boolean isConfigured() {
		return apiKey != null && !apiKey.isBlank();
	}

	private String maskKey() {
		String k = apiKey.trim();
		return k.length() <= 8 ? "****" : k.substring(0, 4) + "..." + k.substring(k.length() - 4);
	}

	public String chat(AiChatRequest req) {
		return ask(req).text();
	}

	/** Tra loi kem danh sach san pham goi y (de frontend hien the co anh). */
	public AiChatResponse reply(AiChatRequest req) {
		Answer a = ask(req);
		return new AiChatResponse(a.text(), a.itemIds());
	}

	private Answer ask(AiChatRequest req) {
		if (!isConfigured()) {
			log.error("Chua cau hinh app.ai.api-key (bien GEMINI_API_KEY trong .env)");
			throw new BadRequestException(MSG_CONFIG);
		}
		boolean hasImage = req.getImageBase64() != null && !req.getImageBase64().isBlank();
		if (hasImage) {
			String type = req.getImageMimeType() == null ? "" : req.getImageMimeType().toLowerCase();
			if (!IMAGE_TYPES.contains(type)) {
				throw new BadRequestException("Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP");
			}
			if (req.getImageBase64().length() > MAX_IMAGE_BASE64) {
				throw new BadRequestException("Ảnh quá lớn, vui lòng chọn ảnh dưới 5 MB");
			}
			if (req.getMessage() == null || req.getMessage().isBlank()) {
				req.setMessage("Đây là ảnh món đồ mình cần. Bạn xem giúp và gợi ý món tương tự đang cho thuê nhé.");
			}
		}
		if (req.getMessage() == null || req.getMessage().isBlank()) {
			throw new BadRequestException("Nội dung câu hỏi không được để trống");
		}
		if (req.getMessage().length() > MAX_MESSAGE_LENGTH) {
			throw new BadRequestException("Câu hỏi quá dài, vui lòng rút gọn dưới " + MAX_MESSAGE_LENGTH + " ký tự");
		}

		AiCatalog.Snapshot snap = catalog.get();
		HttpEntity<String> entity = new HttpEntity<>(buildBody(req, snap.text()).toString(), buildHeaders());
		// Gui khoa qua tham so ?key= (giong cach goi tren trinh duyet), hop voi ca khoa
		// dang "AIza..." lan "AQ...."
		String keyParam = URLEncoder.encode(apiKey.trim(), StandardCharsets.UTF_8);

		for (String modelCandidate : modelCandidates()) {
			URI url = URI.create(API_BASE + modelCandidate + ":generateContent?key=" + keyParam);

			for (int attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
				try {
					// Nhan ve dang chuoi roi tu doc JSON: Spring Boot 4 dung Jackson 3, khong tu
					// chuyen duoc sang JsonNode cua Jackson 2 (loi handleMissingInstantiator)
					String raw = restTemplate.postForObject(url, entity, String.class);
					return withItems(modelCandidate, extractText(parseJson(raw)), snap.ids());

				} catch (HttpClientErrorException.NotFound e) {
					log.warn("Gemini model '{}' khong ton tai (404), chuyen model khac", modelCandidate);
					lastError = modelCandidate + ": 404 model khong ton tai";
					break; // sang model tiep theo

				} catch (HttpClientErrorException.TooManyRequests | HttpServerErrorException
						| ResourceAccessException e) {
					// 429, 5xx (503 high demand...), timeout/mat mang -> thu lai
					log.warn("Gemini model '{}' loi tam thoi (lan {}/{}): {}", modelCandidate, attempt,
							MAX_ATTEMPTS_PER_MODEL, e.getMessage());
					lastError = modelCandidate + ": " + shorten(e.getMessage());
					if (attempt < MAX_ATTEMPTS_PER_MODEL) {
						sleep(BACKOFF_MS * attempt);
					}

				} catch (HttpClientErrorException e) {
					// 400/401/403: key sai, request sai... doi model cung vo ich
					log.error("Gemini tu choi request (model '{}'): {} - {}", modelCandidate, e.getStatusCode(),
							e.getResponseBodyAsString());
					lastError = modelCandidate + ": " + e.getStatusCode().value() + " "
							+ shorten(e.getResponseBodyAsString());
					throw new BadRequestException(MSG_CONFIG + " (mã " + e.getStatusCode().value() + ")");

				} catch (RestClientException e) {
					log.warn("Gemini model '{}' loi khong xac dinh: {}", modelCandidate, e.getMessage());
					lastError = modelCandidate + ": " + shorten(e.getMessage());
					break;
				}
			}
		}

		log.error("Tat ca model Gemini deu khong phan hoi: {}", modelCandidates());
		throw new BadRequestException(MSG_BUSY);
	}

	/** Tach dong [[SP: ...]] khoi cau tra loi, chi giu ma san pham co that. */
	private Answer withItems(String model, String text, Set<Long> validIds) {
		List<Long> ids = new ArrayList<>();
		Matcher m = ITEM_TAG.matcher(text);
		while (m.find()) {
			for (String part : m.group(1).split("[,;\\s#]+")) {
				if (part.isBlank())
					continue;
				try {
					Long id = Long.valueOf(part.trim());
					if (validIds.contains(id) && !ids.contains(id) && ids.size() < MAX_SUGGESTED_ITEMS) {
						ids.add(id);
					}
				} catch (NumberFormatException ignored) {
					// bo qua ma khong phai so
				}
			}
		}
		String clean = ITEM_TAG.matcher(text).replaceAll("").trim();
		if (clean.isEmpty() && !ids.isEmpty()) {
			clean = "Đây là vài món phù hợp với bạn:";
		}
		return new Answer(model, clean, ids);
	}

	private ObjectNode buildBody(AiChatRequest req, String catalogText) {
		ObjectNode body = mapper.createObjectNode();

		// System prompt: truong system_instruction rieng cua Gemini (kem danh sach san
		// pham that)
		double feeRate = settingsService.getDouble("service_fee_rate", 0.05);
		String feeText = new java.math.BigDecimal(feeRate * 100).setScale(2, java.math.RoundingMode.HALF_UP)
				.stripTrailingZeros().toPlainString();
		String system = SYSTEM_PROMPT + "\n\nPHÍ DỊCH VỤ HIỆN TẠI (lấy từ cài đặt hệ thống, luôn dùng số này): "
				+ feeText + "% trên tiền thuê, người thuê trả thêm; tiền cọc và phí giao hàng không tính phí dịch vụ."
				+ (catalogText == null || catalogText.isBlank() ? "\n\nHiện chưa có sản phẩm nào đang cho thuê."
						: CATALOG_RULES.replace("%s", catalogText));
		body.putObject("system_instruction").putArray("parts").addObject().put("text", system);

		// Lich su hoi thoai: Gemini dung role "user" va "model" (khong phai
		// "assistant")
		ArrayNode contents = body.putArray("contents");
		List<AiChatRequest.ChatTurn> history = req.getHistory();
		if (history != null) {
			int from = Math.max(0, history.size() - 10);
			for (AiChatRequest.ChatTurn turn : history.subList(from, history.size())) {
				if (turn.getContent() == null || turn.getContent().isBlank())
					continue;
				String role = "assistant".equals(turn.getRole()) ? "model" : "user";
				// Gemini yeu cau luot dau tien la "user": bo qua loi chao cua bot o dau lich su
				if (contents.isEmpty() && "model".equals(role))
					continue;
				ObjectNode c = contents.addObject();
				c.put("role", role);
				c.putArray("parts").addObject().put("text", turn.getContent());
			}
		}
		ObjectNode userMsg = contents.addObject();
		userMsg.put("role", "user");
		ArrayNode userParts = userMsg.putArray("parts");
		if (req.getImageBase64() != null && !req.getImageBase64().isBlank()) {
			// Anh gui kem: Gemini doc anh qua inline_data
			ObjectNode inline = userParts.addObject().putObject("inline_data");
			inline.put("mime_type", req.getImageMimeType().toLowerCase());
			inline.put("data", req.getImageBase64());
		}
		userParts.addObject().put("text", req.getMessage());

		body.putObject("generationConfig").put("maxOutputTokens", MAX_OUTPUT_TOKENS);
		return body;
	}

	private HttpHeaders buildHeaders() {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.APPLICATION_JSON);
		return headers;
	}

	/**
	 * Rut gon thong bao loi va xoa khoa neu lo vao chuoi loi (vi khoa nam tren
	 * URL).
	 */
	private String shorten(String msg) {
		if (msg == null)
			return "";
		String m = msg.replace(apiKey.trim(), "***").replaceAll("\\s+", " ");
		return m.length() > 300 ? m.substring(0, 300) + "..." : m;
	}

	private List<String> modelCandidates() {
		List<String> list = new ArrayList<>();
		if (model != null && !model.isBlank()) {
			list.add(model.trim());
		}
		if (models != null && !models.isBlank()) {
			for (String candidate : models.split("[,;]")) {
				String normalized = candidate.trim();
				if (!normalized.isEmpty() && !list.contains(normalized)) {
					list.add(normalized);
				}
			}
		}
		if (list.isEmpty()) {
			list.add("gemini-3.1-flash-lite");
		}
		return list;
	}

	private JsonNode parseJson(String raw) {
		if (raw == null || raw.isBlank()) {
			return null;
		}
		try {
			return mapper.readTree(raw);
		} catch (Exception e) {
			log.error("Khong doc duoc phan hoi Gemini: {}", shorten(raw));
			lastError = "Phan hoi Gemini khong phai JSON hop le";
			throw new BadRequestException("AI trả về dữ liệu không hợp lệ, vui lòng thử lại");
		}
	}

	private String extractText(JsonNode resp) {
		if (resp == null || !resp.has("candidates") || resp.get("candidates").isEmpty()) {
			throw new BadRequestException(
					"AI không trả về nội dung (có thể câu hỏi bị chặn bởi bộ lọc an toàn), vui lòng thử lại");
		}
		JsonNode parts = resp.get("candidates").get(0).path("content").path("parts");
		StringBuilder sb = new StringBuilder();
		if (parts.isArray()) {
			for (JsonNode p : parts) {
				if (p.hasNonNull("text"))
					sb.append(p.get("text").asText());
			}
		}
		String text = sb.toString().trim();
		if (text.isEmpty()) {
			String reason = resp.get("candidates").get(0).path("finishReason").asText("");
			log.warn("Gemini tra ve noi dung rong, finishReason={}", reason);
			throw new BadRequestException(
					"MAX_TOKENS".equals(reason) ? "Câu trả lời của AI bị cắt ngắn, vui lòng hỏi ngắn gọn hơn"
							: "AI không trả về nội dung, vui lòng thử lại");
		}
		return text;
	}

	private static void sleep(long ms) {
		try {
			Thread.sleep(ms);
		} catch (InterruptedException ie) {
			Thread.currentThread().interrupt();
		}
	}
}