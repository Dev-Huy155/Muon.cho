package backend.EventKit_main.dto.owner;

import java.text.Normalizer;

/** Doi "Nguyễn Thu Hiền" -> "NGUYEN THU HIEN" (dang ten in tren tai khoan ngan hang). */
public final class VietText {
    private VietText() {}

    public static String toBankName(String s) {
        if (s == null) return "";
        String t = s.replace('đ', 'd').replace('Đ', 'D');
        t = Normalizer.normalize(t, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return t.toUpperCase().replaceAll("[^A-Z ]", " ").replaceAll("\\s+", " ").trim();
    }
}
