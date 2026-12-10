package backend.EventKit_main.dto.admin;

import java.util.ArrayList;
import java.util.List;

import lombok.Data;

/**
 * So lieu that cho trang Tong quan / Giao dich cua Admin (tinh tu DB, khong
 * dung du lieu mau).
 */
@Data
public class AdminStatsResponse {
	/**
	 * Doanh thu nen tang = tong phi dich vu cua cac don da thanh toan va khong bi
	 * huy.
	 */
	private long revenue;
	/**
	 * Tong gia tri giao dich (GMV) = tong tien cac don da thanh toan va khong bi
	 * huy.
	 */
	private long gmv;
	private long paidOrders;
	private long revenueThisMonth;
	private long revenueLastMonth;
	/**
	 * % tang/giam doanh thu thang nay so voi thang truoc; null neu thang truoc = 0.
	 */
	private Double revenueTrendPct;

	private long totalUsers;
	private long newUsersThisMonth;
	private long newUsersLastMonth;
	private Double userTrendPct;

	/** Tien nen tang dang giu cho cac don dang dien ra. */
	private long escrowHeld;
	private long escrowOrders;
	/** Tong tien da giai ngan cho chu do (payout released). */
	private long payoutReleased;
	/** Phan payout admin da chuyen khoan that. */
	private long payoutTransferred;
	/** Tong tien hoan cho nguoi thue (hoan coc + hoan do huy). */
	private long refundTotal;
	private long refundTransferred;

	private List<Month> monthly = new ArrayList<>();

	@Data
	public static class Month {
		private String month; // "T11/26"
		private long revenue;
		private long gmv;
		private long orders;
	}
}
