package backend.EventKit_main.service;

import backend.EventKit_main.entity.RefreshToken;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.UnauthorizedException;
import backend.EventKit_main.repository.RefreshTokenRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

@Service
public class RefreshTokenService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final RefreshTokenRepository refreshTokenRepository;
    private final UserRepository userRepository;

    @Value("${app.jwt.refresh-expiration-days:30}")
    private int refreshDays;

    public RefreshTokenService(RefreshTokenRepository refreshTokenRepository, UserRepository userRepository) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.userRepository = userRepository;
    }

    public String issue(User user) {
        byte[] bytes = new byte[48];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        RefreshToken rt = new RefreshToken();
        rt.setUser(user);
        rt.setTokenHash(raw); // don gian hoa: luu truc tiep (du voi do an); he thong that nen hash truoc khi luu
        rt.setExpiresAt(LocalDateTime.now().plusDays(refreshDays));
        refreshTokenRepository.save(rt);
        return raw;
    }

    public User validateAndGetUser(String rawToken) {
        RefreshToken rt = refreshTokenRepository.findByTokenHashAndRevoked(rawToken, 0)
                .orElseThrow(() -> new UnauthorizedException("Refresh token không hợp lệ"));
        if (rt.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new UnauthorizedException("Refresh token đã hết hạn, vui lòng đăng nhập lại");
        }
        return userRepository.findById(rt.getUser().getId())
                .orElseThrow(() -> new UnauthorizedException("Không tìm thấy người dùng"));
    }

    /** Dang xuat khoi moi thiet bi (doi mat khau, dat lai mat khau). */
    @org.springframework.transaction.annotation.Transactional
    public void revokeAll(Long userId) {
        refreshTokenRepository.revokeAllForUser(userId);
    }

    public void revoke(String rawToken) {
        refreshTokenRepository.findByTokenHashAndRevoked(rawToken, 0).ifPresent(rt -> {
            rt.setRevoked(1);
            refreshTokenRepository.save(rt);
        });
    }
}
