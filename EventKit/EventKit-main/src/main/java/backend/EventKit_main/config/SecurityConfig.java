package backend.EventKit_main.config;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import backend.EventKit_main.security.JwtAuthFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

	private final JwtAuthFilter jwtAuthFilter;

	public SecurityConfig(JwtAuthFilter jwtAuthFilter) {
		this.jwtAuthFilter = jwtAuthFilter;
	}

	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
		http.csrf(csrf -> csrf.disable()).cors(cors -> cors.configurationSource(corsConfigurationSource()))
				.sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
				.authorizeHttpRequests(auth -> auth.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
						.requestMatchers("/api/auth/**").permitAll()
						// Giam sat: chi mo endpoint health (tra ve UP/DOWN, khong lo chi tiet)
						.requestMatchers(HttpMethod.GET, "/actuator/health").permitAll()

						// Cong thanh toan goi vao (server-to-server, KHONG co JWT).
						// Bao mat bang chu ky HMAC (SePay) / vnp_SecureHash (VNPAY) trong code.
						.requestMatchers("/api/payments/sepay/webhook").permitAll()
						.requestMatchers("/api/payments/vnpay-return", "/api/payments/vnpay-ipn").permitAll()
						.requestMatchers("/api/payments/vnpay/return", "/api/payments/vnpay/ipn").permitAll()

						.requestMatchers(HttpMethod.GET, "/api/items/mine").authenticated()
						.requestMatchers(HttpMethod.GET, "/api/items", "/api/items/**").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/categories", "/api/categories/**").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/reviews", "/api/reviews/**").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/settings/public").permitAll()
						// Tro ly AI: khach chua dang nhap cung hoi duoc
						.requestMatchers(HttpMethod.POST, "/api/ai/chat").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/ai/status").permitAll()
						.requestMatchers(HttpMethod.GET, "/uploads/**").permitAll().requestMatchers("/api/admin/**")
						.hasRole("ADMIN").anyRequest().authenticated())
				.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
		return http.build();
	}

	@Bean
	public CorsConfigurationSource corsConfigurationSource() {
		CorsConfiguration configuration = new CorsConfiguration();
		// Dùng pattern để chấp nhận mọi cổng localhost và mọi tên miền con của
		// muoncho.site
		configuration.setAllowedOriginPatterns(List.of("http://localhost:*", "http://127.0.0.1:*",
				// Truy cập qua Cloudflare Tunnel
				"https://muoncho.site", "https://*.muoncho.site"));
		configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
		configuration.setAllowedHeaders(List.of("*"));
		configuration.setAllowCredentials(true);
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", configuration);
		return source;
	}
}