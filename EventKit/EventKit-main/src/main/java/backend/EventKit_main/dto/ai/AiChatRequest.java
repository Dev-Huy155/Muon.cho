package backend.EventKit_main.dto.ai;

import java.util.List;

import lombok.Data;

@Data
public class AiChatRequest {
	private String message;
	/**
	 * Lich su hoi thoai gan nhat (toi da ~10 tin) de AI tra loi co ngu canh, tuy
	 * chon.
	 */
	private List<ChatTurn> history;
	/** Anh nguoi dung gui kem (base64, khong co tien to "data:..."), tuy chon. */
	private String imageBase64;
	/** Kieu anh: image/jpeg, image/png, image/webp. */
	private String imageMimeType;

	@Data
	public static class ChatTurn {
		private String role; // "user" | "assistant"
		private String content;
	}
}