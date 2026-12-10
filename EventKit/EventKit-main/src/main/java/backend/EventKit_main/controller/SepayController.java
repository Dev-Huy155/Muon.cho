package backend.EventKit_main.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import backend.EventKit_main.entity.Rental;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.repository.RentalRepository;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.RentalService;
import backend.EventKit_main.service.SepayService;

@RestController
@RequestMapping("/api/payments/sepay")
public class SepayController {

	private final SepayService sepay;
	private final RentalRepository rentalRepo;
	private final CurrentUser me;
	private final RentalService rentalService;

	public SepayController(SepayService sepay, RentalRepository rentalRepo, CurrentUser me, RentalService rentalService) {
		this.sepay = sepay;
		this.rentalRepo = rentalRepo;
		this.me = me;
		this.rentalService = rentalService;
	}

	/** Frontend goi khi nguoi thue chon "Chuyen khoan QR". */
	@PostMapping("/create")
	public Map<String, Object> create(Authentication auth, @RequestParam String rentalId) {
		if (rentalId.startsWith(RentalService.GROUP_PREFIX)) {
			// Nhom don dat tu gio hang: mot ma QR cho tong tien ca nhom
			return sepay.createPayment(rentalId, rentalService.groupAmountDue(me.id(auth), rentalId));
		}
		Rental rental = rentalRepo.findById(rentalId)
				.orElseThrow(() -> new BadRequestException("Không tìm thấy đơn thuê " + rentalId));
		if (!rental.getRenter().getId().equals(me.id(auth)))
			throw new BadRequestException("Bạn không phải người thuê của đơn này");
		if (!"pending_payment".equals(rental.getStatus()))
			throw new BadRequestException("Đơn thuê không ở trạng thái chờ thanh toán");

		// So tien = cot TOTAL_PRICE cua don (tien thue + phi dich vu + phi giao + tien coc).
		// Khi app.sepay.demo-amount > 0 thi so tien nay bi bo qua (luon thu
		// demo-amount).
		Number total = rental.getTotalPrice();
		long rentalAmount = total == null ? 0 : total.longValue();
		return sepay.createPayment(rentalId, rentalAmount);
	}

	/**
	 * Nop coc giao dich trao doi bang chuyen khoan QR. So tien do server tinh theo
	 * nguoi dang dang nhap (coc cua ben do + tien bu neu ho la ben phai bu); client
	 * khong gui so tien.
	 */
	@PostMapping("/exchange/create")
	public Map<String, Object> createExchange(Authentication auth, @RequestParam String exchangeId) {
		return sepay.createExchangeDepositPayment(exchangeId, me.id(auth));
	}

	/** Frontend poll moi 3 giay. */
	@GetMapping("/{code}/status")
	public Map<String, Object> status(@PathVariable String code) {
		return sepay.getStatus(code);
	}

	/**
	 * SePay goi vao day khi tai khoan co tien vao. Phai permitAll trong
	 * SecurityConfig.
	 */
	@PostMapping("/webhook")
	public ResponseEntity<Map<String, Object>> webhook(@RequestBody(required = false) byte[] rawBody,
			@RequestHeader(value = "X-SePay-Signature", required = false) String signature,
			@RequestHeader(value = "X-SePay-Timestamp", required = false) String timestamp,
			@RequestHeader(value = "Authorization", required = false) String authorization) {
		if (rawBody == null || rawBody.length == 0) {
			return ResponseEntity.badRequest().body(Map.of("success", false));
		}
		int httpStatus = sepay.handleWebhook(rawBody, signature, timestamp, authorization);
		return ResponseEntity.status(httpStatus).body(Map.of("success", httpStatus == 200));
	}
}