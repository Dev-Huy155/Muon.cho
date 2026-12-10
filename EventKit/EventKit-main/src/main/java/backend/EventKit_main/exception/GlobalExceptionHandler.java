package backend.EventKit_main.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(ResourceNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse(404, ex.getMessage()));
    }

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ErrorResponse> handleBadRequest(BadRequestException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ErrorResponse(400, ex.getMessage()));
    }

    @ExceptionHandler(UnauthorizedException.class)
    public ResponseEntity<ErrorResponse> handleUnauthorized(UnauthorizedException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new ErrorResponse(401, ex.getMessage()));
    }

    /** Loi co ma HTTP ro rang (module trao doi: 400/403/404/409, CurrentUser: 401). Giu nguyen ma loi. */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> handleStatus(ResponseStatusException ex) {
        int code = ex.getStatusCode().value();
        String msg = ex.getReason() != null ? ex.getReason() : "Yêu cầu không hợp lệ";
        return ResponseEntity.status(code).body(new ErrorResponse(code, msg));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new ErrorResponse(403, "Bạn không có quyền thực hiện thao tác này"));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoResource(NoResourceFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErrorResponse(404, "Không tìm thấy đường dẫn"));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        FieldError fieldError = ex.getBindingResult().getFieldError();
        String message = fieldError != null ? fieldError.getDefaultMessage() : "Dữ liệu không hợp lệ";
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ErrorResponse(400, message));
    }

    /**
     * Loi khong luong truoc: ghi day du vao log (logs/eventkit.log), chi tra cho nguoi dung
     * mot cau chung kem ma loi de tra log. Khong lo cau SQL / cau truc DB ra ngoai.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGeneral(Exception ex) {
        // Loi nghiep vu do trigger Oracle nem ra (RAISE_APPLICATION_ERROR -20000..-20999): bao ro cho nguoi dung
        String business = oracleBusinessError(ex);
        if (business != null) {
            log.warn("Trigger chan thao tac: {}", business);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ErrorResponse(400, business));
        }
        String ref = Long.toString(System.currentTimeMillis(), 36).toUpperCase();
        log.error("Loi he thong [{}]", ref, ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ErrorResponse(500, "Hệ thống đang gặp sự cố, vui lòng thử lại sau. Mã lỗi: " + ref));
    }

    private static final java.util.regex.Pattern ORA_APP =
            java.util.regex.Pattern.compile("ORA-(20\\d{3}):\\s*([^\\r\\n\\]]+)");

    /** Tim ORA-20xxx trong chuoi nguyen nhan; tra ve cau tieng Viet de hien cho nguoi dung (null = khong phai). */
    static String oracleBusinessError(Throwable ex) {
        for (Throwable t = ex; t != null; t = t.getCause() == t ? null : t.getCause()) {
            String m = t.getMessage();
            if (m == null) continue;
            java.util.regex.Matcher mt = ORA_APP.matcher(m);
            if (!mt.find()) continue;
            String code = mt.group(1);
            if ("20020".equals(code))
                return "Có món đang nằm trong một giao dịch trao đổi nên tạm thời chưa cho thuê. Hãy bỏ món đó khỏi đơn rồi thử lại.";
            return mt.group(2).trim();
        }
        return null;
    }
}
