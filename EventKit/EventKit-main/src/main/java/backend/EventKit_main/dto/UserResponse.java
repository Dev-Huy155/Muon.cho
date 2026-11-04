package backend.EventKit_main.dto;

import backend.EventKit_main.entity.User;
import lombok.Data;

@Data
public class UserResponse {
    private Long id;
    private String name;
    private String email;
    private String phone;
    private String role;
    private Boolean isOwner;
    private String avatar;
    private String city;
    private String kycStatus;
    private String kycRejectedReason;
    private Boolean isLocked;
    private String joinedAt;

    public static UserResponse from(User u) {
        UserResponse r = new UserResponse();
        r.setId(u.getId());
        r.setName(u.getFullName());
        r.setEmail(u.getEmail());
        r.setPhone(u.getPhone());
        r.setRole(u.isAdminFlag() ? "admin" : "user");
        r.setIsOwner(u.isOwnerFlag());
        r.setAvatar(u.getFullName() != null && !u.getFullName().isEmpty()
                ? u.getFullName().substring(0, 1).toUpperCase() : "U");
        r.setCity(u.getCity());
        r.setKycStatus(u.getKycStatus());
        r.setKycRejectedReason(u.getKycRejectedReason());
        r.setIsLocked(u.isLockedFlag());
        r.setJoinedAt(u.getCreatedAt() != null ? u.getCreatedAt().toLocalDate().toString() : null);
        return r;
    }
}
