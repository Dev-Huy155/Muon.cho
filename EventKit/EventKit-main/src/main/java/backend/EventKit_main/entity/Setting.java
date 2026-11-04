package backend.EventKit_main.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/** Bang cau hinh dang key-value, dung cho Admin Settings (vi du: phi dich vu %). */
@Entity
@Table(name = "SETTINGS")
@Getter
@Setter
public class Setting {
    @Id
    @Column(name = "SETTING_KEY", length = 100)
    private String key;

    @Column(name = "SETTING_VALUE", length = 500)
    private String value;

    @Column(name = "DESCRIPTION", length = 500)
    private String description;
}
