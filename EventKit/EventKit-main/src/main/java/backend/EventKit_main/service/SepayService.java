package backend.EventKit_main.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import backend.EventKit_main.entity.SepayPayment;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exchange.ExchangeService;
import backend.EventKit_main.repository.SepayPaymentRepository;

/**
 * Thanh toan chuyen khoan VietQR vao tai khoan ngan hang, SePay bao "tien ve"
 * qua webhook. CHI DUNG CHO DEMO (so tien nho, nguoi test la ban be). Khong
 * dung de giu tien that cho nguoi la.
 */
@Service
public class SepayService {

	private static final Logger log = LoggerFactory.getLogger(SepayService.class);
	private static final SecureRandom RANDOM = new SecureRandom();
	private static final long TIMESTAMP_TOLERANCE_SECONDS = 300;

	public static final String REF_RENTAL = "RENTAL";
	public static final String REF_EXCHANGE = "EXCHANGE";

	private final SepayPaymentRepository repo;
	private final ExchangeService exchangeService;
	private final RentalService rentalService;
	private final ObjectMapper mapper = new ObjectMapper();

	@Value("${app.sepay.bank-code}")
	private String bankCode;

	@Value("${app.sepay.account-number}")
	private String accountNumber;

	@Value("${app.sepay.account-name:}")
	private String accountName;

	/** vietqr (mac dinh, img.vietqr.io) hoac sepay (dung qr-base-url ben duoi) */
	@Value("${app.sepay.qr-provider:vietqr}")
	private String qrProvider;

	@Value("${app.sepay.qr-base-url:https://vietqr.app/img}")
	private String qrBaseUrl;

	@Value("${app.sepay.code-prefix:MUON}")
	private String codePrefix;

	@Value("${app.sepay.code-digits:8}")
	private int codeDigits;

	@Value("${app.sepay.expire-minutes:15}")
	private int expireMinutes;

	/**
	 * > 0: moi don chi thu dung so tien nay (vd 10000) - an toan khi demo bang tien
	 * that
	 */
	@Value("${app.sepay.demo-amount:10000}")
	private long demoAmount;

	/**
	 * > 0: moi lan nop coc TRAO DOI chi thu dung so tien nay (vd 2000). 0 = thu
	 * dung tien coc that
	 */
	@Value("${app.sepay.exchange-demo-amount:0}")
	private long exchangeDemoAmount;

	/** Neu ban chon xac thuc HMAC-SHA256 khi tao webhook tren SePay */
	@Value("${app.sepay.webhook-secret:}")
	private String webhookSecret;

	/** Neu ban chon xac thuc API Key khi tao webhook tren SePay */
	@Value("${app.sepay.api-key:}")
	private String apiKey;

	public SepayService(SepayPaymentRepository repo, ExchangeService exchangeService, RentalService rentalService) {
		this.repo = repo;
		this.exchangeService = exchangeService;
		this.rentalService = rentalService;
	}

	// ------------------------------------------------------------------ tao thanh
	// toan

	/** Thanh toan don thue. */
	@Transactional
	public Map<String, Object> createPayment(String rentalId, long rentalAmountVnd) {
		return createPayment(REF_RENTAL, rentalId, null, rentalAmountVnd);
	}

	/**
	 * Nop coc giao dich trao doi: so tien do ExchangeService tinh (coc + tien bu
	 * neu co).
	 */
	@Transactional
	public Map<String, Object> createExchangeDepositPayment(String exchangeId, long userId) {
		long due = exchangeService.depositDue(exchangeId, userId);
		return createPayment(REF_EXCHANGE, exchangeId, userId, due);
	}

	private Map<String, Object> createPayment(String refType, String refId, Long userId, long realAmountVnd) {
		long demo = REF_EXCHANGE.equals(refType) ? exchangeDemoAmount : demoAmount;
		long amount = demo > 0 ? demo : realAmountVnd;
		if (amount <= 0) {
			throw new BadRequestException("Số tiền thanh toán không hợp lệ");
		}

		SepayPayment p = new SepayPayment();
		p.setPaymentCode(newUniqueCode());
		p.setRentalId(refId);
		p.setRefType(refType);
		p.setUserId(userId);
		p.setAmount(amount);
		p.setExpiresAt(LocalDateTime.now().plusMinutes(expireMinutes));
		repo.save(p);

		Map<String, Object> res = new LinkedHashMap<>();
		res.put("code", p.getPaymentCode());
		res.put("amount", amount);
		res.put("bankCode", bankCode);
		res.put("accountNumber", accountNumber);
		res.put("accountName", accountName);
		// Gui kem mui gio (vd 2026-11-24T22:47:00+07:00) de trinh duyet dem nguoc dung
		res.put("expiresAt", p.getExpiresAt().atZone(ZoneId.systemDefault()).toOffsetDateTime().toString());
		res.put("qrUrl", buildQrUrl(amount, p.getPaymentCode()));
		return res;
	}

	public Map<String, Object> getStatus(String code) {
		SepayPayment p = repo.findByPaymentCode(code)
				.orElseThrow(() -> new BadRequestException("Không tìm thấy mã thanh toán"));
		String status = p.getStatus();
		// Khong ghi EXPIRED xuong DB: neu khach chuyen tre van ghi nhan duoc tien
		if ("PENDING".equals(status) && LocalDateTime.now().isAfter(p.getExpiresAt())) {
			status = "EXPIRED";
		}
		return Map.of("code", code, "status", status, "refType", p.getRefType(), "refId", p.getRentalId());
	}

	// ------------------------------------------------------------------ webhook

	/** @return HTTP status nen tra ve cho SePay */
	@Transactional
	public int handleWebhook(byte[] rawBody, String signature, String timestamp, String authorization) {
		if (!isAuthentic(rawBody, signature, timestamp, authorization)) {
			log.warn("SePay webhook bi tu choi: sai chu ky / API key");
			return 401;
		}

		JsonNode tx;
		try {
			tx = mapper.readTree(rawBody);
		} catch (Exception e) {
			return 400;
		}
		if (tx == null || !tx.hasNonNull("id")) {
			return 400;
		}

		long sepayId = tx.get("id").asLong();
		long amount = tx.path("transferAmount").asLong(0);
		String type = tx.path("transferType").asText("");
		String code = resolveCode(tx);

		if (!"in".equalsIgnoreCase(type) || code == null) {
			log.info("SePay tx {} bo qua (type={}, code={})", sepayId, type, code);
			return 200; // tra 200 de SePay khong gui lai
		}

		int updated = repo.markPaid(code, sepayId, amount, tx.path("referenceCode").asText(null), LocalDateTime.now());
		if (updated == 1) {
			log.info("SePay: ma {} da thanh toan {}d (tx {})", code, amount, sepayId);
			SepayPayment p = repo.findByPaymentCode(code).orElseThrow();
			onPaid(p);
		} else {
			// Trung lap, ma khong ton tai, hoac chuyen thieu -> ghi log de admin xu ly tay
			log.warn("SePay tx {} khong khop don nao duoc cap nhat (code={}, amount={})", sepayId, code, amount);
		}
		return 200;
	}

	/** Goi khi thanh toan thanh cong lan dau. */
	private void onPaid(SepayPayment p) {
		if (REF_EXCHANGE.equals(p.getRefType())) {
			try {
				// Chay trong transaction rieng (REQUIRES_NEW): neu giao dich trao doi da bi huy
				// / da nop
				// thi chi phan trao doi bi rollback, ban ghi "da nhan tien" van duoc luu de
				// admin hoan tay.
				exchangeService.payDepositFromGateway(p.getRentalId(), p.getUserId(),
						"Nộp cọc qua chuyển khoản " + p.getPaymentCode());
			} catch (Exception e) {
				log.error("SePay: da nhan tien {} nhung khong ghi nhan duoc coc trao doi {} (user {}): {}",
						p.getPaymentCode(), p.getRentalId(), p.getUserId(), e.getMessage());
			}
			return;
		}
		// Don thue: pending_payment -> escrow_held, tao Payout 'held' (tien thue + phi
		// giao) cho chu do
		rentalService.confirmPaymentSuccess(p.getRentalId());
	}

	// ------------------------------------------------------------------ helpers

	private boolean isAuthentic(byte[] rawBody, String signature, String timestamp, String authorization) {
		if (!webhookSecret.isBlank()) {
			if (signature == null || timestamp == null) {
				return false;
			}
			long ts;
			try {
				ts = Long.parseLong(timestamp.trim());
			} catch (NumberFormatException e) {
				return false;
			}
			if (Math.abs(Instant.now().getEpochSecond() - ts) > TIMESTAMP_TOLERANCE_SECONDS) {
				return false;
			}
			String expected = "sha256=" + hmacSha256Hex(webhookSecret, timestamp.trim(), rawBody);
			return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
					signature.trim().getBytes(StandardCharsets.UTF_8));
		}
		if (!apiKey.isBlank()) {
			return authorization != null && authorization.trim().equals("Apikey " + apiKey);
		}
		log.error("Chua cau hinh app.sepay.webhook-secret hoac app.sepay.api-key");
		return false;
	}

	private static String hmacSha256Hex(String secret, String timestamp, byte[] body) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
			mac.update((timestamp + ".").getBytes(StandardCharsets.UTF_8));
			mac.update(body);
			return HexFormat.of().formatHex(mac.doFinal());
		} catch (Exception e) {
			throw new IllegalStateException(e);
		}
	}

	/**
	 * Uu tien truong "code" SePay da tach san; neu trong thi tu tim trong noi dung
	 * chuyen khoan.
	 */
	private String resolveCode(JsonNode tx) {
		String code = tx.path("code").asText("");
		if (!code.isBlank()) {
			return code.trim().toUpperCase();
		}
		Pattern pattern = Pattern.compile(Pattern.quote(codePrefix.toUpperCase()) + "\\d{" + codeDigits + "}");
		Matcher m = pattern.matcher(tx.path("content").asText("").toUpperCase());
		return m.find() ? m.group() : null;
	}

	/**
	 * Tao link anh VietQR: app ngan hang quet se dien san STK, so tien, noi dung.
	 */
	private String buildQrUrl(long amount, String content) {
		if ("sepay".equalsIgnoreCase(qrProvider)) {
			return qrBaseUrl + "?acc=" + enc(accountNumber) + "&bank=" + enc(bankCode) + "&amount=" + amount + "&des="
					+ enc(content);
		}
		// VietQR Quick Link: https://img.vietqr.io/image/{BANK}-{STK}-{TEMPLATE}.png
		return "https://img.vietqr.io/image/" + enc(bankCode) + "-" + enc(accountNumber) + "-compact2.png?amount="
				+ amount + "&addInfo=" + enc(content) + "&accountName=" + enc(accountName);
	}

	private String newUniqueCode() {
		for (int i = 0; i < 10; i++) {
			StringBuilder sb = new StringBuilder(codePrefix.toUpperCase());
			for (int d = 0; d < codeDigits; d++) {
				sb.append(RANDOM.nextInt(10));
			}
			String code = sb.toString();
			if (!repo.existsByPaymentCode(code)) {
				return code;
			}
		}
		throw new IllegalStateException("Không tạo được mã thanh toán");
	}

	private static String enc(String s) {
		return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8).replace("+", "%20");
	}
}