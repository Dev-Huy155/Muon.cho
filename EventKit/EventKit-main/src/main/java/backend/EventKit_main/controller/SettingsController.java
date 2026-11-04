package backend.EventKit_main.controller;

import backend.EventKit_main.dto.settings.SettingResponse;
import backend.EventKit_main.dto.settings.SettingUpdateRequest;
import backend.EventKit_main.service.SettingsService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class SettingsController {

    private final SettingsService settingsService;
    public SettingsController(SettingsService settingsService) { this.settingsService = settingsService; }

    /** Cong khai: FE co the doc phi dich vu hien tai de hien thi chinh xac luc tinh gia truoc khi dat thue. */
    @GetMapping("/api/settings/public")
    public ResponseEntity<List<SettingResponse>> publicSettings() { return ResponseEntity.ok(settingsService.all()); }

    /** Chi Admin - man hinh Admin Settings. */
    @GetMapping("/api/admin/settings")
    public ResponseEntity<List<SettingResponse>> adminSettings() { return ResponseEntity.ok(settingsService.all()); }

    @PutMapping("/api/admin/settings/{key}")
    public ResponseEntity<SettingResponse> update(@PathVariable String key, @RequestBody SettingUpdateRequest req) {
        return ResponseEntity.ok(settingsService.update(key, req.getValue()));
    }
}
