package backend.EventKit_main.service;

import backend.EventKit_main.dto.settings.SettingResponse;
import backend.EventKit_main.entity.Setting;
import backend.EventKit_main.exception.ResourceNotFoundException;
import backend.EventKit_main.repository.SettingRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class SettingsService {

    private final SettingRepository settingRepository;

    public SettingsService(SettingRepository settingRepository) {
        this.settingRepository = settingRepository;
    }

    public List<SettingResponse> all() {
        return settingRepository.findAll().stream().map(SettingResponse::from).collect(Collectors.toList());
    }

    public SettingResponse update(String key, String value) {
        Setting s = settingRepository.findById(key)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy cấu hình: " + key));
        s.setValue(value);
        return SettingResponse.from(settingRepository.save(s));
    }

    public double getDouble(String key, double fallback) {
        return settingRepository.findById(key).map(s -> {
            try { return Double.parseDouble(s.getValue()); } catch (Exception e) { return fallback; }
        }).orElse(fallback);
    }

    public int getInt(String key, int fallback) {
        return settingRepository.findById(key).map(s -> {
            try { return Integer.parseInt(s.getValue()); } catch (Exception e) { return fallback; }
        }).orElse(fallback);
    }
}
