package backend.EventKit_main.dto.settings;

import backend.EventKit_main.entity.Setting;
import lombok.Data;

@Data
public class SettingResponse {
    private String key;
    private String value;
    private String description;

    public static SettingResponse from(Setting s) {
        SettingResponse r = new SettingResponse();
        r.setKey(s.getKey());
        r.setValue(s.getValue());
        r.setDescription(s.getDescription());
        return r;
    }
}
