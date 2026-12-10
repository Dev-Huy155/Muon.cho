package backend.EventKit_main.exchange;

import static backend.EventKit_main.exchange.Ex.bad;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.security.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;

/**
 * API người dùng. Mọi đường dẫn /api/exchange/** yêu cầu đăng nhập (không
 * permitAll). Client KHÔNG gửi số tiền, giá trị hay trạng thái: server tự tính
 * từ DB.
 */
@RestController
@RequestMapping("/api/exchange")
public class ExchangeController {
	private final ExchangeService svc;
	private final ExchangeCatalogService catalog;
	private final CurrentUser me;
	private final JdbcTemplate jdbc;

	public ExchangeController(ExchangeService svc, ExchangeCatalogService catalog, CurrentUser me, JdbcTemplate jdbc) {
		this.svc = svc;
		this.catalog = catalog;
		this.me = me;
		this.jdbc = jdbc;
	}

	public record ProposeReq(String kind, Long myItemId, Long targetItemId, String dueDate, String message) {
	}

	public record ActionReq(String note, List<String> evidenceUrls, String serialSeen, String outcome) {
	}

	private static String ip(HttpServletRequest req) {
		String x = req.getHeader("X-Forwarded-For");
		return x != null ? x.split(",")[0].trim() : req.getRemoteAddr();
	}

	@GetMapping("/market")
	public List<Map<String, Object>> market(Authentication auth, @RequestParam(required = false) String kind,
			@RequestParam(required = false) String q, @RequestParam(required = false) Long categoryId) {
		return catalog.market(me.id(auth), kind, q, categoryId);
	}

	/** Quy tắc nhóm hàng đã mở trao đổi (để form hiển thị đúng lựa chọn). */
	@GetMapping("/rules")
	public List<Map<String, Object>> rules(Authentication auth) {
		me.id(auth);
		List<Map<String, Object>> out = new ArrayList<>();
		for (Map<String, Object> r : catalog.rules())
			if (Boolean.TRUE.equals(r.get("configured")))
				out.add(r);
		return out;
	}

	@GetMapping("/items/mine")
	public List<Map<String, Object>> myItems(Authentication auth) {
		return catalog.myItems(me.id(auth));
	}

	@PutMapping("/items/{itemId}/swap-profile")
	public Map<String, Object> saveProfile(Authentication auth, @PathVariable long itemId,
			@RequestBody ExchangeCatalogService.SwapProfile p) {
		catalog.saveSwapProfile(me.id(auth), itemId, p);
		return Map.of("ok", true);
	}

	@GetMapping("/mine")
	public List<Map<String, Object>> mine(Authentication auth) {
		return svc.mine(me.id(auth));
	}

	@PostMapping
	public Map<String, Object> propose(Authentication auth, @RequestBody ProposeReq r) {
		if (r.kind() == null || r.myItemId() == null || r.targetItemId() == null)
			throw bad("Thiếu thông tin đề nghị");
		String id = svc.propose(me.id(auth), r.kind(), r.myItemId(), r.targetItemId(), r.dueDate(), r.message());
		return Map.of("id", id);
	}

	@GetMapping("/{id}")
	public Map<String, Object> detail(Authentication auth, @PathVariable String id) {
		return svc.detail(id, me.id(auth), me.isAdmin(auth));
	}

	/**
	 * accept | reject | cancel | sign | pay-deposit | received | close | dispute |
	 * resolve
	 */
	@PostMapping("/{id}/{slug}")
	public Map<String, Object> act(Authentication auth, HttpServletRequest req, @PathVariable String id,
			@PathVariable String slug, @RequestBody(required = false) ActionReq b) {
		ExAction action;
		try {
			action = ExAction.fromSlug(slug);
		} catch (IllegalArgumentException e) {
			throw bad(e.getMessage());
		}
		if (action == ExAction.EXPIRE || action == ExAction.AUTO_CLOSE)
			throw bad("Hành động chỉ dành cho hệ thống");
		ActionReq x = b == null ? new ActionReq(null, null, null, null) : b;
		return svc.act(id, me.id(auth), me.isAdmin(auth), action,
				new ExchangeService.Body(x.note(), x.evidenceUrls(), x.serialSeen(), x.outcome(), ip(req)));
	}
}
