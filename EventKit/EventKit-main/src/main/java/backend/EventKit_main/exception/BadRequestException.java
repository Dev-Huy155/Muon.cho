package backend.EventKit_main.exception;

public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) { super(message); }
}
