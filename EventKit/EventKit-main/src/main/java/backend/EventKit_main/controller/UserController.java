package backend.EventKit_main.controller;

import backend.EventKit_main.dto.UserResponse;
import backend.EventKit_main.dto.UserUpdateRequest;
import backend.EventKit_main.security.CurrentUser;
import backend.EventKit_main.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;
    private final CurrentUser currentUser;

    public UserController(UserService userService, CurrentUser currentUser) {
        this.userService = userService;
        this.currentUser = currentUser;
    }

    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateMe(@RequestBody UserUpdateRequest req) {
        return ResponseEntity.ok(userService.update(currentUser.getUserId(), req));
    }
}
