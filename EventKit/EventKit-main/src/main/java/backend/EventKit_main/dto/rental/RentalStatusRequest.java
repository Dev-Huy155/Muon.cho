package backend.EventKit_main.dto.rental;

import java.util.List;

import lombok.Data;

@Data
public class RentalStatusRequest {
	/**
	 * CONFIRM | REJECT | DELIVERED | RECEIVED | RETURNED | RELEASE | CANCEL |
	 * NO_SHOW
	 */
	private String action;
	/**
	 * Bat buoc voi DELIVERED (chu do) va RETURNED (nguoi thue): anh tinh trang do
	 */
	private List<String> evidenceUrls;
	private String note;
}
