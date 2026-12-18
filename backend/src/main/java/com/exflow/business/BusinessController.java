package com.exflow.business;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/business")
public class BusinessController {

    private final BusinessService businessService;

    public BusinessController(BusinessService businessService) {
        this.businessService = businessService;
    }

    @GetMapping("/configuration")
    public ResponseEntity<BusinessConfigurationResponse> getConfiguration() {
        return ResponseEntity.ok(businessService.getConfiguration());
    }

    @PatchMapping("/profile")
    public ResponseEntity<BusinessConfigurationResponse> updateProfile(
            @Valid @RequestBody UpdateBusinessProfileRequest request
    ) {
        return ResponseEntity.ok(businessService.updateProfile(request));
    }

    @PatchMapping("/display-currency")
    public ResponseEntity<DisplayCurrencyPreferenceResponse> updateDisplayCurrency(
            @Valid @RequestBody UpdateDisplayCurrencyRequest request
    ) {
        return ResponseEntity.ok(businessService.updateDisplayCurrency(request));
    }
}
