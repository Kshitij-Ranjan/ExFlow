package com.exflow.onboarding;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfiguration;
import com.exflow.business.BusinessConfigurationRepository;
import com.exflow.business.BusinessRepository;
import com.exflow.business.OpeningBalance;
import com.exflow.business.OpeningBalanceRepository;
import com.exflow.category.CategoryService;
import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.exception.ExFlowException;
import com.exflow.owner.Owner;
import com.exflow.owner.OwnerRepository;
import com.exflow.security.CurrentOwnerAccessor;
import com.exflow.validation.DateValidationHelper;
import com.exflow.validation.MonetaryValidationHelper;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;

@Service
public class OnboardingService {

    private static final String OWNER_UNIQUE_CONSTRAINT = "uk_businesses_owner";

    private final CurrentOwnerAccessor currentOwnerAccessor;
    private final OwnerRepository ownerRepository;
    private final BusinessRepository businessRepository;
    private final BusinessConfigurationRepository configurationRepository;
    private final OpeningBalanceRepository openingBalanceRepository;
    private final CurrencyRegistry currencyRegistry;
    private final MonetaryValidationHelper monetaryValidationHelper;
    private final DateValidationHelper dateValidationHelper;
    private final CategoryService categoryService;
    private final Clock utcClock;

    public OnboardingService(
            CurrentOwnerAccessor currentOwnerAccessor,
            OwnerRepository ownerRepository,
            BusinessRepository businessRepository,
            BusinessConfigurationRepository configurationRepository,
            OpeningBalanceRepository openingBalanceRepository,
            CurrencyRegistry currencyRegistry,
            MonetaryValidationHelper monetaryValidationHelper,
            DateValidationHelper dateValidationHelper,
            CategoryService categoryService,
            Clock utcClock
    ) {
        this.currentOwnerAccessor = currentOwnerAccessor;
        this.ownerRepository = ownerRepository;
        this.businessRepository = businessRepository;
        this.configurationRepository = configurationRepository;
        this.openingBalanceRepository = openingBalanceRepository;
        this.currencyRegistry = currencyRegistry;
        this.monetaryValidationHelper = monetaryValidationHelper;
        this.dateValidationHelper = dateValidationHelper;
        this.categoryService = categoryService;
        this.utcClock = utcClock;
    }

    @Transactional
    public OnboardingResponse completeOnboarding(BusinessOnboardingRequest request) {
        Long ownerId = currentOwnerAccessor.requireCurrentOwnerId();
        Owner owner = ownerRepository.findById(ownerId)
                .orElseThrow(() -> ExFlowException.unauthorized(
                        "OWNER_NOT_FOUND",
                        "Authenticated owner account could not be resolved."
                ));

        CurrencyDefinition baseCurrency = currencyRegistry.requireBaseCurrency(
                request.baseCurrency(),
                "baseCurrency"
        );
        BigDecimal scaledOpening = monetaryValidationHelper.validateSignedAmount(
                request.openingBalanceAmount(),
                baseCurrency,
                "openingBalanceAmount"
        );
        dateValidationHelper.validatePastOrPresentUtc(
                request.openingBalanceDate(),
                utcClock,
                "INVALID_OPENING_BALANCE_DATE",
                "openingBalanceDate",
                "Opening balance date cannot be in the future (UTC)."
        );

        Instant now = Instant.now(utcClock);
        try {
            Business business = businessRepository.saveAndFlush(new Business(
                    owner,
                    request.businessName().trim(),
                    request.businessType().trim(),
                    request.location().trim(),
                    now
            ));

            BusinessConfiguration config = configurationRepository.saveAndFlush(new BusinessConfiguration(
                    business,
                    baseCurrency.code(),
                    baseCurrency.code(),
                    now
            ));

            OpeningBalance opening = openingBalanceRepository.saveAndFlush(new OpeningBalance(
                    business,
                    scaledOpening,
                    baseCurrency.code(),
                    request.openingBalanceDate(),
                    now
            ));

            categoryService.seedDefaultCategoriesForBusiness(business, now);

            return new OnboardingResponse(
                    business.getId(),
                    business.getBusinessName(),
                    business.getBusinessType(),
                    business.getLocation(),
                    config.getBaseCurrency(),
                    config.getDisplayCurrency(),
                    new OnboardingResponse.OpeningBalanceDetails(
                            opening.getAmount(),
                            opening.getCurrency(),
                            opening.getAsOfDate()
                    ),
                    business.getOnboardedAt()
            );
        } catch (DataIntegrityViolationException ex) {
            if (isDuplicateOwnerWorkspaceViolation(ex)) {
                throw ExFlowException.conflict(
                        "ALREADY_ONBOARDED",
                        "This owner already has a configured business workspace in V1."
                );
            }
            throw ex;
        }
    }

    private boolean isDuplicateOwnerWorkspaceViolation(DataIntegrityViolationException ex) {
        Throwable cursor = ex;
        while (cursor != null) {
            if (cursor instanceof ConstraintViolationException cve) {
                String constraintName = cve.getConstraintName();
                if (matchesOwnerUniqueConstraint(constraintName)) {
                    return true;
                }
            }
            String message = cursor.getMessage();
            if (message != null && message.toLowerCase(Locale.ROOT).contains(OWNER_UNIQUE_CONSTRAINT)) {
                return true;
            }
            cursor = cursor.getCause();
        }
        return false;
    }

    private boolean matchesOwnerUniqueConstraint(String constraintName) {
        if (constraintName == null || constraintName.isBlank()) {
            return false;
        }
        String normalized = constraintName.toLowerCase(Locale.ROOT).trim();
        return normalized.equals(OWNER_UNIQUE_CONSTRAINT)
                || normalized.endsWith("." + OWNER_UNIQUE_CONSTRAINT);
    }
}
