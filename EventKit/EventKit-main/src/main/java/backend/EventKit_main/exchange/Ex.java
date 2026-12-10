package backend.EventKit_main.exchange;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Clob;
import java.time.LocalDate;
import java.util.Map;

/** Hàm tiện ích dùng chung cho module trao đổi (đọc giá trị Oracle trả về, tạo lỗi HTTP). */
final class Ex {
    private Ex() { }

    static ResponseStatusException bad(String m)      { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
    static ResponseStatusException forbidden(String m){ return new ResponseStatusException(HttpStatus.FORBIDDEN, m); }
    static ResponseStatusException notFound(String m) { return new ResponseStatusException(HttpStatus.NOT_FOUND, m); }
    static ResponseStatusException conflict(String m) { return new ResponseStatusException(HttpStatus.CONFLICT, m); }

    static long lng(Map<String, Object> m, String k) {
        Object o = m.get(k);
        return o == null ? 0L : ((Number) o).longValue();
    }
    static Long lngOrNull(Map<String, Object> m, String k) {
        Object o = m.get(k);
        return o == null ? null : ((Number) o).longValue();
    }
    static String str(Map<String, Object> m, String k) {
        Object o = m.get(k);
        return o == null ? null : o.toString();
    }

    /** DATE của Oracle có thể về dạng Timestamp, Date hoặc chuỗi tùy driver: đọc đủ các dạng. */
    static LocalDate date(Object o) {
        if (o == null) return null;
        if (o instanceof java.sql.Timestamp t) return t.toLocalDateTime().toLocalDate();
        if (o instanceof java.sql.Date d) return d.toLocalDate();
        if (o instanceof java.util.Date d) return new java.sql.Timestamp(d.getTime()).toLocalDateTime().toLocalDate();
        String s = o.toString();
        return LocalDate.parse(s.substring(0, Math.min(10, s.length())));
    }

    static String clob(Object o) {
        if (o == null) return null;
        if (o instanceof Clob c) {
            try { return c.getSubString(1, (int) c.length()); } catch (Exception e) { return ""; }
        }
        return o.toString();
    }

    /** Chuẩn hóa serial: IN HOA, bỏ khoảng trắng và dấu gạch. Dùng cả khi lưu lẫn khi so khớp. */
    static String normSerial(String s) {
        if (s == null) return null;
        String n = s.toUpperCase().replaceAll("[\\s\\-_.]", "");
        return n.isEmpty() ? null : n;
    }

    /** Chỉ lộ 4 ký tự cuối để đối phương nhận ra, không đủ để khai khống khi xác nhận đã nhận. */
    static String serialHint(String normalized) {
        if (normalized == null) return null;
        int n = normalized.length();
        return "••••" + normalized.substring(Math.max(0, n - 4));
    }
}
