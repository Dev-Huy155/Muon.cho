package backend.EventKit_main.service;

import backend.EventKit_main.dto.auth.AuthResponse;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.exception.BadRequestException;
import backend.EventKit_main.exception.UnauthorizedException;
import backend.EventKit_main.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;

/**
 * Dang nhap / dang ky bang Google va Facebook.
 * Frontend lay token qua popup, backend KHONG tin token ma phai hoi lai Google/Facebook
 * (va kiem tra token cap cho dung ung dung cua minh) truoc khi tao hoac cho dang nhap tai khoan.
 */
@Service
public class SocialAuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final RestTemplate restTemplate;
    private final UserRepository userRepository;
    private final AuthService authService;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    @Value("${app.google.client-id:}")
    private String googleClientId;
    @Value("${app.facebook.app-id:}")
    private String facebookAppId;
    @Value("${app.facebook.app-secret:}")
    private String facebookAppSecret;

    public SocialAuthService(RestTemplate restTemplate, UserRepository userRepository, AuthService authService,
                              org.springframework.security.crypto.password.PasswordEncoder passwordEncoder) {
        this.restTemplate = restTemplate;
        this.userRepository = userRepository;
        this.authService = authService;
        this.passwordEncoder = passwordEncoder;
    }

    // ------------------------------------------------------------------ GOOGLE
    @Transactional
    public AuthResponse loginWithGoogle(String accessToken) {
        if (googleClientId == null || googleClientId.isBlank()) {
            throw new BadRequestException("Chưa cấu hình app.google.client-id trong application.properties");
        }
        try {
            // 1) Hoi Google token nay cua ai, cap cho ung dung nao, con han khong
            Map<String, Object> info = restTemplate.getForObject(
                    "https://oauth2.googleapis.com/tokeninfo?access_token=" + enc(accessToken), Map.class);
            if (info == null || !info.containsKey("sub")) throw new UnauthorizedException("Token Google không hợp lệ");

            String aud = (String) info.get("aud");
            if (!googleClientId.equals(aud)) {
                throw new UnauthorizedException("Token Google không được cấp cho ứng dụng này");
            }
            String email = (String) info.get("email");
            boolean emailVerified = "true".equalsIgnoreCase((String) info.get("email_verified"));
            if (email == null || !emailVerified) {
                throw new BadRequestException("Tài khoản Google chưa có email đã xác minh");
            }
            String sub = (String) info.get("sub");

            // 2) Lay ten + anh dai dien
            HttpHeaders h = new HttpHeaders();
            h.setBearerAuth(accessToken);
            Map<String, Object> profile = restTemplate.exchange("https://www.googleapis.com/oauth2/v3/userinfo",
                    HttpMethod.GET, new HttpEntity<>(h), Map.class).getBody();
            String name = profile != null ? (String) profile.get("name") : email;
            String picture = profile != null ? (String) profile.get("picture") : null;

            return findOrCreate("google", sub, email, name, picture, true);
        } catch (RestClientException e) {
            throw new UnauthorizedException("Không xác minh được token Google (token sai hoặc đã hết hạn)");
        }
    }

    // ---------------------------------------------------------------- FACEBOOK
    @Transactional
    public AuthResponse loginWithFacebook(String accessToken) {
        if (facebookAppId.isBlank() || facebookAppSecret.isBlank()) {
            throw new BadRequestException("Chưa cấu hình app.facebook.app-id / app.facebook.app-secret trong application.properties");
        }
        try {
            // 1) Kiem tra token co thuoc app cua minh khong (chong dung token cua app khac)
            String appToken = facebookAppId + "|" + facebookAppSecret;
            Map<String, Object> debug = restTemplate.getForObject(
                    "https://graph.facebook.com/debug_token?input_token=" + enc(accessToken)
                            + "&access_token=" + enc(appToken), Map.class);
            Map<String, Object> data = debug == null ? null : (Map<String, Object>) debug.get("data");
            if (data == null || !(Boolean) data.get("is_valid")
                    || !facebookAppId.equals(data.get("app_id"))) {
                throw new UnauthorizedException("Token Facebook không hợp lệ");
            }

            // 2) Lay thong tin nguoi dung
            Map<String, Object> me = restTemplate.getForObject(
                    "https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token="
                            + enc(accessToken), Map.class);
            if (me == null || !me.containsKey("id")) throw new UnauthorizedException("Không lấy được thông tin Facebook");

            String fbId = (String) me.get("id");
            String name = me.containsKey("name") ? (String) me.get("name") : "Người dùng Facebook";
            String email = me.containsKey("email") ? (String) me.get("email") : "";
            String picture = me.containsKey("picture") ? ((Map<String, Object>) me.get("picture")).get("data") != null ? (String) ((Map<String, Object>) me.get("picture")).get("data") : null : null;

            // Facebook co the khong tra email (tai khoan dang ky bang SDT) -> dung email tam
            boolean hasRealEmail = !email.isBlank();
            if (!hasRealEmail) email = "fb_" + fbId + "@facebook.local";

            return findOrCreate("facebook", fbId, email, name, picture, hasRealEmail);
        } catch (RestClientException e) {
            throw new UnauthorizedException("Không xác minh được token Facebook (token sai hoặc đã hết hạn)");
        }
    }

    // ------------------------------------------------------------------ CHUNG
    /**
     * 1) Da tung dang nhap bang provider nay -> dang nhap luon.
     * 2) Email da co tai khoan: Google (email da xac minh) -> noi tai khoan; Facebook -> tu choi de tranh chiem tai khoan.
     * 3) Chua co -> tao tai khoan moi.
     */
    private AuthResponse findOrCreate(String provider, String providerId, String email, String name,
                                       String picture, boolean emailTrusted) {
        User user = userRepository.findByAuthProviderAndProviderId(provider, providerId).orElse(null);

        if (user == null) {
            User existing = userRepository.findByEmail(email).orElse(null);
            if (existing != null) {
                if (!"google".equals(provider) || !emailTrusted) {
                    throw new BadRequestException("Email " + email
                            + " đã đăng ký bằng mật khẩu. Hãy đăng nhập bằng email và mật khẩu.");
                }
                // Google da xac minh email -> an toan de lien ket vao tai khoan hien co
                existing.setAuthProvider(provider);
                existing.setProviderId(providerId);
                existing.setEmailVerified(1);
                if (existing.getAvatarUrl() == null) existing.setAvatarUrl(picture);
                user = userRepository.save(existing);
            } else {
                User u = new User();
                u.setFullName(name);
                u.setEmail(email);
                u.setPasswordHash(passwordEncoder.encode(randomPassword())); // khong dung de dang nhap
                u.setAvatarUrl(picture);
                u.setIsOwner(0);
                u.setIsAdmin(0);
                u.setEmailVerified(emailTrusted ? 1 : 0);
                u.setAuthProvider(provider);
                u.setProviderId(providerId);
                user = userRepository.save(u);
            }
        }
        return authService.issueFor(user);
    }

    private String randomPassword() {
        byte[] b = new byte[32];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}