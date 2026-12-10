package backend.EventKit_main.dto.ai;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiChatResponse {
	private String reply;
	/** Id cac san pham AI goi y (toi da 4) de frontend hien the kem anh. */
	private List<Long> itemIds;

	public AiChatResponse(String reply) {
		this(reply, List.of());
	}
}