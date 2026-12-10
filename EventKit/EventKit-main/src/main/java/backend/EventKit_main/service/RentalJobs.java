package backend.EventKit_main.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Tac vu dinh ky cua don thue. Moi 5 phut: huy cac don "cho thanh toan" qua han
 * (so phut lay tu SETTINGS.payment_timeout_minutes, mac dinh 30) va nha lich
 * cho nguoi khac. Tat bang app.rental.auto-expire=false.
 */
@Component
public class RentalJobs {
	private static final Logger log = LoggerFactory.getLogger(RentalJobs.class);

	private final RentalService rentalService;

	@Value("${app.rental.auto-expire:true}")
	private boolean enabled;

	public RentalJobs(RentalService rentalService) {
		this.rentalService = rentalService;
	}

	@Scheduled(initialDelay = 60_000, fixedDelay = 300_000)
	public void expireUnpaidRentals() {
		if (!enabled)
			return;
		try {
			rentalService.expireUnpaid();
		} catch (Exception e) {
			log.error("Loi khi tu huy don qua han thanh toan", e);
		}
	}
}
