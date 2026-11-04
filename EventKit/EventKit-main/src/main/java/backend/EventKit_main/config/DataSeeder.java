package backend.EventKit_main.config;

import backend.EventKit_main.entity.Category;
import backend.EventKit_main.entity.Setting;
import backend.EventKit_main.entity.User;
import backend.EventKit_main.repository.CategoryRepository;
import backend.EventKit_main.repository.SettingRepository;
import backend.EventKit_main.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

/** Tu dong tao danh muc, tai khoan Admin, va cac Setting mac dinh trong lan chay dau tien. */
@Component
public class DataSeeder implements CommandLineRunner {

    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final SettingRepository settingRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email:admin@mail.com}")
    private String adminEmail;
    @Value("${app.admin.password:Admin@123}")
    private String adminPassword;

    public DataSeeder(CategoryRepository categoryRepository, UserRepository userRepository,
                       SettingRepository settingRepository, PasswordEncoder passwordEncoder) {
        this.categoryRepository = categoryRepository;
        this.userRepository = userRepository;
        this.settingRepository = settingRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        if (categoryRepository.count() == 0) {
            List<String> names = List.of("Váy & Đầm", "Máy ảnh", "Đồ cắm trại",
                    "Âm thanh", "Phụ kiện chụp ảnh", "Trang trí sự kiện");
            for (String n : names) {
                Category c = new Category(); c.setName(n);
                categoryRepository.save(c);
            }
            System.out.println(">>> [Seeder] Da tao " + names.size() + " danh muc");
        }

        if (!userRepository.existsByEmail(adminEmail)) {
            User admin = new User();
            admin.setFullName("Admin");
            admin.setEmail(adminEmail);
            admin.setPasswordHash(passwordEncoder.encode(adminPassword));
            admin.setIsAdmin(1);
            admin.setIsOwner(0);
            admin.setKycStatus("verified");
            admin.setEmailVerified(1);
            admin.setCity("TP.HCM");
            userRepository.save(admin);
            System.out.println(">>> [Seeder] Da tao tai khoan Admin: " + adminEmail);
        }

        seedSetting("service_fee_rate", "0.05", "Tỷ lệ phí dịch vụ tính trên tiền thuê (0.05 = 5%)");
        seedSetting("min_rental_days", "1", "Số ngày thuê tối thiểu");
        seedSetting("payout_delay_days", "3", "Số ngày sau khi hoàn tất mới cho phép giải ngân");
    }

    private void seedSetting(String key, String value, String desc) {
        if (!settingRepository.existsById(key)) {
            Setting s = new Setting();
            s.setKey(key); s.setValue(value); s.setDescription(desc);
            settingRepository.save(s);
        }
    }
}
