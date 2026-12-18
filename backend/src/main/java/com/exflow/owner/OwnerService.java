package com.exflow.owner;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessConfigurationRepository;
import com.exflow.business.BusinessRepository;
import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import com.exflow.security.CurrentOwnerAccessor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
public class OwnerService {

    private final CurrentOwnerAccessor currentOwnerAccessor;
    private final OwnerRepository ownerRepository;
    private final BusinessRepository businessRepository;
    private final BusinessConfigurationRepository configurationRepository;
    private final OwnerMapper ownerMapper;
    private final PasswordEncoder passwordEncoder;
    private final Clock utcClock;

    public OwnerService(
            CurrentOwnerAccessor currentOwnerAccessor,
            OwnerRepository ownerRepository,
            BusinessRepository businessRepository,
            BusinessConfigurationRepository configurationRepository,
            OwnerMapper ownerMapper,
            PasswordEncoder passwordEncoder,
            Clock utcClock
    ) {
        this.currentOwnerAccessor = currentOwnerAccessor;
        this.ownerRepository = ownerRepository;
        this.businessRepository = businessRepository;
        this.configurationRepository = configurationRepository;
        this.ownerMapper = ownerMapper;
        this.passwordEncoder = passwordEncoder;
        this.utcClock = utcClock;
    }

    @Transactional(readOnly = true)
    public OwnerProfileResponse getProfile() {
        Long ownerId = currentOwnerAccessor.requireCurrentOwnerId();
        return getProfileByOwnerId(ownerId);
    }

    @Transactional(readOnly = true)
    public OwnerProfileResponse getProfileByOwnerId(Long ownerId) {
        Owner owner = requireOwnerById(ownerId);
        return buildProfileResponse(owner);
    }

    @Transactional
    public OwnerProfileResponse updateProfile(UpdateOwnerProfileRequest request) {
        Long ownerId = currentOwnerAccessor.requireCurrentOwnerId();
        Owner owner = requireOwnerById(ownerId);
        owner.updateProfile(request.fullName(), Instant.now(utcClock));
        ownerRepository.saveAndFlush(owner);
        return buildProfileResponse(owner);
    }

    @Transactional
    public ChangePasswordResponse changePassword(ChangePasswordRequest request) {
        Long ownerId = currentOwnerAccessor.requireCurrentOwnerId();
        Owner owner = requireOwnerById(ownerId);

        if (!request.newPassword().equals(request.confirmPassword())) {
            throw ExFlowException.badRequest(
                    "PASSWORD_CONFIRMATION_MISMATCH",
                    "New password and confirmation do not match.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "confirmPassword",
                            "New password and confirmation must match."
                    ))
            );
        }

        if (!passwordEncoder.matches(request.currentPassword(), owner.getPasswordHash())) {
            throw ExFlowException.badRequest(
                    "INVALID_CURRENT_PASSWORD",
                    "Current password is incorrect.",
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            "currentPassword",
                            "Current password is incorrect."
                    ))
            );
        }

        Instant now = Instant.now(utcClock);
        owner.changePassword(passwordEncoder.encode(request.newPassword()), now);
        ownerRepository.saveAndFlush(owner);

        return new ChangePasswordResponse(
                now,
                "Password updated successfully.",
                "ExFlow V1 uses stateless JWT tokens; existing sessions in other tabs or devices remain valid until token expiration."
        );
    }

    private Owner requireOwnerById(Long ownerId) {
        return ownerRepository.findById(ownerId)
                .orElseThrow(() -> ExFlowException.unauthorized(
                        "OWNER_NOT_FOUND",
                        "Authenticated owner account could not be resolved."
                ));
    }

    private OwnerProfileResponse buildProfileResponse(Owner owner) {
        Optional<Business> businessOpt = businessRepository.findByOwnerId(owner.getId());
        Optional<BusinessConfiguration> configOpt = businessOpt
                .flatMap(biz -> configurationRepository.findByBusinessId(biz.getId()));
        return ownerMapper.toProfileResponse(owner, businessOpt, configOpt);
    }
}
