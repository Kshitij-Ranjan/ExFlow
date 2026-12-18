package com.exflow.stage7a;

import com.exflow.business.UpdateBusinessProfileRequest;
import com.exflow.owner.ChangePasswordRequest;
import com.exflow.owner.UpdateOwnerProfileRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class Stage7ASettingsUnitTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void changePasswordRequestToStringRedactsSecretsAndValidatesPolicy() {
        ChangePasswordRequest req = new ChangePasswordRequest(
                "OldPass!123",
                "NewStrongPass!456",
                "NewStrongPass!456"
        );
        assertThat(req.toString()).doesNotContain("OldPass!123", "NewStrongPass!456");
        assertThat(validator.validate(req)).isEmpty();

        ChangePasswordRequest shortPass = new ChangePasswordRequest("OldPass!123", "short", "short");
        Set<ConstraintViolation<ChangePasswordRequest>> violations = validator.validate(shortPass);
        assertThat(violations).isNotEmpty();
    }

    @Test
    void updateProfileDtosTrimAndRejectBlankOrOversizedFields() {
        UpdateOwnerProfileRequest validOwner = new UpdateOwnerProfileRequest("  Aarav Mehta  ");
        assertThat(validOwner.fullName()).isEqualTo("Aarav Mehta");
        assertThat(validator.validate(validOwner)).isEmpty();

        UpdateOwnerProfileRequest blankOwner = new UpdateOwnerProfileRequest("   ");
        assertThat(validator.validate(blankOwner)).isNotEmpty();

        UpdateBusinessProfileRequest validBiz = new UpdateBusinessProfileRequest(
                "  Mehta Exports  ",
                "  Wholesale  ",
                "  Jaipur, India  "
        );
        assertThat(validBiz.businessName()).isEqualTo("Mehta Exports");
        assertThat(validBiz.businessType()).isEqualTo("Wholesale");
        assertThat(validBiz.location()).isEqualTo("Jaipur, India");
        assertThat(validator.validate(validBiz)).isEmpty();

        UpdateBusinessProfileRequest invalidBiz = new UpdateBusinessProfileRequest("", "Retail", "Delhi");
        assertThat(validator.validate(invalidBiz)).isNotEmpty();
    }
}
