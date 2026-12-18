package com.exflow.owner;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/owner")
public class OwnerController {

    private final OwnerService ownerService;

    public OwnerController(OwnerService ownerService) {
        this.ownerService = ownerService;
    }

    @GetMapping("/me")
    public ResponseEntity<OwnerProfileResponse> getProfile() {
        return ResponseEntity.ok(ownerService.getProfile());
    }

    @PatchMapping("/me")
    public ResponseEntity<OwnerProfileResponse> updateProfile(
            @Valid @RequestBody UpdateOwnerProfileRequest request
    ) {
        return ResponseEntity.ok(ownerService.updateProfile(request));
    }

    @PostMapping("/password")
    public ResponseEntity<ChangePasswordResponse> changePassword(
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        return ResponseEntity.ok(ownerService.changePassword(request));
    }
}
