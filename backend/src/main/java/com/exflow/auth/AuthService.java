package com.exflow.auth;

import com.exflow.exception.ExFlowException;
import com.exflow.owner.Owner;
import com.exflow.owner.OwnerProfileResponse;
import com.exflow.owner.OwnerRepository;
import com.exflow.owner.OwnerService;
import com.exflow.security.JwtTokenProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Locale;

@Service
public class AuthService {

    private final OwnerRepository ownerRepository;
    private final OwnerService ownerService;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final Clock utcClock;

    public AuthService(
            OwnerRepository ownerRepository,
            OwnerService ownerService,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            Clock utcClock
    ) {
        this.ownerRepository = ownerRepository;
        this.ownerService = ownerService;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.utcClock = utcClock;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        if (ownerRepository.existsByEmail(normalizedEmail)) {
            throw ExFlowException.conflict(
                    "EMAIL_ALREADY_EXISTS",
                    "An owner account with email '" + normalizedEmail + "' already exists."
            );
        }

        String passwordHash = passwordEncoder.encode(request.password());
        Owner owner = new Owner(
                request.fullName().trim(),
                normalizedEmail,
                passwordHash,
                Instant.now(utcClock)
        );

        try {
            owner = ownerRepository.saveAndFlush(owner);
        } catch (DataIntegrityViolationException ex) {
            throw ExFlowException.conflict(
                    "EMAIL_ALREADY_EXISTS",
                    "An owner account with email '" + normalizedEmail + "' already exists."
            );
        }

        String token = jwtTokenProvider.generateAccessToken(owner.getId(), owner.getEmail());
        OwnerProfileResponse profile = new OwnerProfileResponse(
                owner.getId(),
                owner.getFullName(),
                owner.getEmail(),
                false,
                null
        );

        return new AuthResponse(
                token,
                "Bearer",
                jwtTokenProvider.getExpirationSeconds(),
                profile
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        Owner owner = ownerRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> ExFlowException.unauthorized(
                        "INVALID_CREDENTIALS",
                        "Invalid email or password."
                ));

        if (!passwordEncoder.matches(request.password(), owner.getPasswordHash())) {
            throw ExFlowException.unauthorized(
                    "INVALID_CREDENTIALS",
                    "Invalid email or password."
            );
        }

        String token = jwtTokenProvider.generateAccessToken(owner.getId(), owner.getEmail());
        OwnerProfileResponse profile = ownerService.getProfileByOwnerId(owner.getId());

        return new AuthResponse(
                token,
                "Bearer",
                jwtTokenProvider.getExpirationSeconds(),
                profile
        );
    }

    private String normalizeEmail(String rawEmail) {
        return rawEmail.trim().toLowerCase(Locale.ROOT);
    }
}
