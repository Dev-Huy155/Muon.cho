package backend.EventKit_main.security;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Component
public class CurrentUser {
    private final JdbcTemplate jdbcTemplate;

    public CurrentUser(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Long getUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập");
        }
        return id(auth);
    }

    public long id(Authentication auth) {
        if (auth == null || auth.getName() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập");
        }

        Object principal = auth.getPrincipal();
        if (principal instanceof Long userId) {
            return userId;
        }
        if (principal instanceof Number number) {
            return number.longValue();
        }
        if (principal instanceof String raw && !raw.isBlank()) {
            try {
                return Long.parseLong(raw);
            } catch (NumberFormatException ignored) {
                // continue with fallback lookup
            }
        }

        String name = auth.getName();
        try {
            return Long.parseLong(name);
        } catch (NumberFormatException ignored) {
            // continue with fallback lookup
        }

        List<Long> ids = jdbcTemplate.queryForList(
                "SELECT user_id FROM users WHERE LOWER(email) = LOWER(?)",
                Long.class,
                name
        );

        if (ids.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không tìm thấy tài khoản");
        }
        return ids.get(0);
    }

    public Long idOrNull(Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return null;
        }

        try {
            return id(auth);
        } catch (ResponseStatusException ex) {
            return null;
        }
    }

    public boolean isAdmin(Authentication auth) {
        if (auth == null) {
            return false;
        }
        return auth.getAuthorities().stream()
                .anyMatch(authority ->
                        authority.getAuthority().equalsIgnoreCase("ROLE_ADMIN")
                                || authority.getAuthority().equalsIgnoreCase("ADMIN"));
    }

    public boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return isAdmin(auth);
    }
}