package backend.EventKit_main.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import backend.EventKit_main.dto.admin.AdminStatsResponse;
import backend.EventKit_main.entity.Payout;
import backend.EventKit_main.entity.Refund;
import backend.EventKit_main.entity.Rental;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.repository.PayoutRepository;
import backend.EventKit_main.repository.RefundRepository;
import backend.EventKit_main.repository.RentalRepository;
import backend.EventKit_main.repository.UserRepository;

@Service
public class AdminStatsService {

	/** Don da thanh toan, dang dien ra: tien van nam o nen tang. */
	static final Set<String> ACTIVE = Set.of("escrow_held", "confirmed", "item_received", "in_use", "returned",
			"disputed");

	private final RentalRepository rentalRepository;
	private final PayoutRepository payoutRepository;
	private final RefundRepository refundRepository;
	private final UserRepository userRepository;
	private final Clock clock;

	public AdminStatsService(RentalRepository rentalRepository, PayoutRepository payoutRepository,
			RefundRepository refundRepository, UserRepository userRepository, Clock clock) {
		this.rentalRepository = rentalRepository;
		this.payoutRepository = payoutRepository;
		this.refundRepository = refundRepository;
		this.userRepository = userRepository;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public AdminStatsResponse stats() {
		AdminStatsResponse s = new AdminStatsResponse();
		YearMonth now = YearMonth.from(LocalDateTime.now(clock));
		YearMonth last = now.minusMonths(1);

		Map<YearMonth, AdminStatsResponse.Month> months = new LinkedHashMap<>();
		for (int i = 5; i >= 0; i--) {
			YearMonth ym = now.minusMonths(i);
			AdminStatsResponse.Month m = new AdminStatsResponse.Month();
			m.setMonth("T" + ym.getMonthValue() + "/" + String.valueOf(ym.getYear()).substring(2));
			months.put(ym, m);
		}

		List<Rental> rentals = rentalRepository.findAll();
		for (Rental r : rentals) {
			// Don cu co the chua ghi PAYMENT_STATUS: trang thai da qua buoc thanh toan cung
			// coi la da tra tien
			boolean paid = "paid".equals(r.getPaymentStatus()) || ACTIVE.contains(r.getStatus())
					|| "deposit_refunded".equals(r.getStatus());
			if (paid && ACTIVE.contains(r.getStatus())) {
				s.setEscrowHeld(s.getEscrowHeld() + nz(r.getTotalPrice()));
				s.setEscrowOrders(s.getEscrowOrders() + 1);
			}
			// Don huy da hoan lai toan bo phi dich vu -> khong tinh vao doanh thu
			if (!paid || "cancelled".equals(r.getStatus()))
				continue;

			long fee = nz(r.getServiceFee());
			long total = nz(r.getTotalPrice());
			s.setRevenue(s.getRevenue() + fee);
			s.setGmv(s.getGmv() + total);
			s.setPaidOrders(s.getPaidOrders() + 1);

			if (r.getCreatedAt() == null)
				continue;
			YearMonth ym = YearMonth.from(r.getCreatedAt());
			if (ym.equals(now))
				s.setRevenueThisMonth(s.getRevenueThisMonth() + fee);
			if (ym.equals(last))
				s.setRevenueLastMonth(s.getRevenueLastMonth() + fee);
			AdminStatsResponse.Month m = months.get(ym);
			if (m != null) {
				m.setRevenue(m.getRevenue() + fee);
				m.setGmv(m.getGmv() + total);
				m.setOrders(m.getOrders() + 1);
			}
		}
		s.setRevenueTrendPct(trend(s.getRevenueThisMonth(), s.getRevenueLastMonth()));
		s.getMonthly().addAll(months.values());

		for (Payout p : payoutRepository.findAll()) {
			if (!"released".equals(p.getStatus()))
				continue;
			s.setPayoutReleased(s.getPayoutReleased() + nz(p.getAmount()));
			if (p.getTransferredAt() != null)
				s.setPayoutTransferred(s.getPayoutTransferred() + nz(p.getAmount()));
		}
		for (Refund f : refundRepository.findAll()) {
			s.setRefundTotal(s.getRefundTotal() + nz(f.getAmount()));
			if ("transferred".equals(f.getStatus()))
				s.setRefundTransferred(s.getRefundTransferred() + nz(f.getAmount()));
		}

		for (User u : userRepository.findAll()) {
			if (u.getIsAdmin() != null && u.getIsAdmin() == 1)
				continue;
			s.setTotalUsers(s.getTotalUsers() + 1);
			if (u.getCreatedAt() == null)
				continue;
			YearMonth ym = YearMonth.from(u.getCreatedAt());
			if (ym.equals(now))
				s.setNewUsersThisMonth(s.getNewUsersThisMonth() + 1);
			if (ym.equals(last))
				s.setNewUsersLastMonth(s.getNewUsersLastMonth() + 1);
		}
		s.setUserTrendPct(trend(s.getNewUsersThisMonth(), s.getNewUsersLastMonth()));
		return s;
	}

	static Double trend(long current, long previous) {
		if (previous <= 0)
			return null;
		return Math.round((current - previous) * 1000.0 / previous) / 10.0;
	}

	private static long nz(Long v) {
		return v == null ? 0L : v;
	}
}
