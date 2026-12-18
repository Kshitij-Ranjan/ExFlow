package com.exflow.business;

import com.exflow.common.currency.CurrencyDefinition;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolution;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import com.exflow.security.CurrentOwnerAccessor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.List;

@Service
public class BusinessService {

    private final CurrentOwnerAccessor currentOwnerAccessor;
    private final BusinessRepository businessRepository;
    private final BusinessConfigurationRepository configurationRepository;
    private final OpeningBalanceRepository openingBalanceRepository;
    private final CurrencyRegistry currencyRegistry;
    private final DisplayCurrencyResolver displayCurrencyResolver;
    private final Clock utcClock;

    public BusinessService(
            CurrentOwnerAccessor currentOwnerAccessor,
            BusinessRepository businessRepository,
            BusinessConfigurationRepository configurationRepository,
            OpeningBalanceRepository openingBalanceRepository,
            CurrencyRegistry currencyRegistry,
            DisplayCurrencyResolver displayCurrencyResolver,
            Clock utcClock
    ) {
        this.currentOwnerAccessor = currentOwnerAccessor;
        this.businessRepository = businessRepository;
        this.configurationRepository = configurationRepository;
        this.openingBalanceRepository = openingBalanceRepository;
        this.currencyRegistry = currencyRegistry;
        this.displayCurrencyResolver = displayCurrencyResolver;
        this.utcClock = utcClock;
    }

    /**
     * Resolves the business workspace strictly owned by the authenticated owner from JWT context.
     * Never trusts client-supplied business IDs.
     */
    @Transactional(readOnly = true)
    public OwnedWorkspaceContext requireOwnedWorkspace() {
        Long ownerId = currentOwnerAccessor.requireCurrentOwnerId();
        Business business = businessRepository.findByOwnerId(ownerId)
                .orElseThrow(() -> ExFlowException.preconditionFailed(
                        "BUSINESS_NOT_ONBOARDED",
                        "Complete business onboarding before accessing workspace configuration."
                ));

        BusinessConfiguration configuration = configurationRepository.findByBusinessId(business.getId())
                .orElseThrow(() -> new IllegalStateException(
                        "Missing business_configurations record for businessId=" + business.getId()
                ));

        OpeningBalance openingBalance = openingBalanceRepository.findByBusinessId(business.getId())
                .orElseThrow(() -> new IllegalStateException(
                        "Missing opening_balances record for businessId=" + business.getId()
                ));

        return new OwnedWorkspaceContext(business, configuration, openingBalance);
    }

    @Transactional(readOnly = true)
    public BusinessConfigurationResponse getConfiguration() {
        return buildConfigurationResponse(requireOwnedWorkspace());
    }

    @Transactional
    public BusinessConfigurationResponse updateProfile(UpdateBusinessProfileRequest request) {
        OwnedWorkspaceContext workspace = requireOwnedWorkspace();
        Business business = workspace.business();
        business.updateProfile(
                request.businessName(),
                request.businessType(),
                request.location(),
                Instant.now(utcClock)
        );
        businessRepository.saveAndFlush(business);
        return buildConfigurationResponse(workspace);
    }

    private BusinessConfigurationResponse buildConfigurationResponse(OwnedWorkspaceContext workspace) {
        Business business = workspace.business();
        BusinessConfiguration config = workspace.configuration();
        OpeningBalance opening = workspace.openingBalance();

        CurrencyDefinition currencyDef = currencyRegistry.requireBaseCurrency(
                opening.getCurrency(),
                "baseCurrency"
        );
        BigDecimal scaledOpening = opening.getAmount()
                .setScale(currencyDef.minorUnitDigits(), RoundingMode.HALF_UP);

        return new BusinessConfigurationResponse(
                business.getId(),
                business.getBusinessName(),
                business.getBusinessType(),
                business.getLocation(),
                config.getBaseCurrency(),
                config.getDisplayCurrency(),
                new BusinessConfigurationResponse.OpeningBalanceSummary(
                        scaledOpening,
                        opening.getCurrency(),
                        opening.getAsOfDate()
                ),
                business.getOnboardedAt()
        );
    }

    @Transactional
    public DisplayCurrencyPreferenceResponse updateDisplayCurrency(UpdateDisplayCurrencyRequest request) {
        OwnedWorkspaceContext workspace = requireOwnedWorkspace();
        CurrencyDefinition displayDef = currencyRegistry.requireDisplayCurrency(
                request.displayCurrency(),
                "displayCurrency"
        );

        BusinessConfiguration config = workspace.configuration();
        config.updateDisplayCurrency(displayDef.code(), Instant.now(utcClock));
        configurationRepository.save(config);

        DisplayCurrencyResolution resolution = displayCurrencyResolver.resolve(
                config.getBaseCurrency(),
                config.getDisplayCurrency()
        );

        return new DisplayCurrencyPreferenceResponse(
                config.getBaseCurrency(),
                config.getDisplayCurrency(),
                resolution
        );
    }

    /**
     * Resolves an optional request-level display currency override (defaulting to the workspace preference)
     * strictly under V1 Option 3 unavailable-by-default rules.
     */
    public DisplayCurrencyResolution resolveDisplayCurrency(
            BusinessConfiguration config,
            String requestedDisplayCurrency
    ) {
        String effectiveRequest;
        if (requestedDisplayCurrency == null) {
            effectiveRequest = config.getDisplayCurrency();
        } else if (requestedDisplayCurrency.isBlank()) {
            throw ExFlowException.badRequest(
                    "VALIDATION_ERROR",
                    "displayCurrency must not be blank.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("displayCurrency", "Must not be blank."))
            );
        } else {
            effectiveRequest = requestedDisplayCurrency;
        }
        return displayCurrencyResolver.resolve(config.getBaseCurrency(), effectiveRequest);
    }
}
