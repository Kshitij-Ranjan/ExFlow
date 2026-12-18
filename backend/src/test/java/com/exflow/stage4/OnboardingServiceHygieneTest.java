package com.exflow.stage4;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfigurationRepository;
import com.exflow.business.BusinessRepository;
import com.exflow.business.BusinessService;
import com.exflow.business.OpeningBalanceRepository;
import com.exflow.category.CategoryService;
import com.exflow.category.TransactionCategoryRepository;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.exception.ExFlowException;
import com.exflow.onboarding.BusinessOnboardingRequest;
import com.exflow.onboarding.OnboardingService;
import com.exflow.owner.Owner;
import com.exflow.owner.OwnerRepository;
import com.exflow.security.AuthenticatedOwnerPrincipal;
import com.exflow.security.CurrentOwnerAccessor;
import com.exflow.validation.DateValidationHelper;
import com.exflow.validation.MonetaryValidationHelper;
import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OnboardingServiceHygieneTest {

    private final Clock fixedClock = Clock.fixed(Instant.parse("2026-12-15T12:00:00Z"), ZoneOffset.UTC);

    private AtomicBoolean existsByOwnerCalled;
    private AtomicBoolean openingSaveCalled;
    private AtomicBoolean configSaveCalled;
    private AtomicReference<RuntimeException> businessSaveException;
    private AtomicReference<RuntimeException> configSaveException;
    private OnboardingService onboardingService;

    @BeforeEach
    void setUp() {
        existsByOwnerCalled = new AtomicBoolean(false);
        openingSaveCalled = new AtomicBoolean(false);
        configSaveCalled = new AtomicBoolean(false);
        businessSaveException = new AtomicReference<>();
        configSaveException = new AtomicReference<>();

        Owner storedOwner = new Owner(
                "Aarav Mehta",
                "aarav@mehtatraders.example",
                "$2a$10$hash",
                Instant.now(fixedClock)
        );
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                new AuthenticatedOwnerPrincipal(42L, "aarav@mehtatraders.example"),
                null,
                List.of()
        ));

        OwnerRepository ownerRepository = proxyRepo(OwnerRepository.class, (method, args) -> {
            if ("findById".equals(method)) {
                return Optional.of(storedOwner);
            }
            throw new UnsupportedOperationException(method);
        });

        BusinessRepository businessRepository = proxyRepo(BusinessRepository.class, (method, args) -> {
            if ("existsByOwnerId".equals(method)) {
                existsByOwnerCalled.set(true);
                return false;
            }
            if ("saveAndFlush".equals(method)) {
                RuntimeException ex = businessSaveException.get();
                if (ex != null) {
                    throw ex;
                }
                return args[0];
            }
            throw new UnsupportedOperationException(method);
        });

        BusinessConfigurationRepository configurationRepository = proxyRepo(
                BusinessConfigurationRepository.class,
                (method, args) -> {
                    if ("saveAndFlush".equals(method)) {
                        configSaveCalled.set(true);
                        RuntimeException ex = configSaveException.get();
                        if (ex != null) {
                            throw ex;
                        }
                        return args[0];
                    }
                    throw new UnsupportedOperationException(method);
                }
        );

        OpeningBalanceRepository openingBalanceRepository = proxyRepo(
                OpeningBalanceRepository.class,
                (method, args) -> {
                    if ("saveAndFlush".equals(method)) {
                        openingSaveCalled.set(true);
                        return args[0];
                    }
                    throw new UnsupportedOperationException(method);
                }
        );

        TransactionCategoryRepository categoryRepository = proxyRepo(
                TransactionCategoryRepository.class,
                (method, args) -> {
                    if ("existsByBusinessId".equals(method)) {
                        return false;
                    }
                    if ("saveAllAndFlush".equals(method)) {
                        return args[0];
                    }
                    throw new UnsupportedOperationException(method);
                }
        );

        CategoryService categoryService = new CategoryService(
                new BusinessService(
                        new CurrentOwnerAccessor(),
                        businessRepository,
                        configurationRepository,
                        openingBalanceRepository,
                        new CurrencyRegistry(),
                        new DisplayCurrencyResolver(new CurrencyRegistry(), (b, t) -> Optional.empty()),
                        fixedClock
                ),
                categoryRepository,
                fixedClock
        );

        onboardingService = new OnboardingService(
                new CurrentOwnerAccessor(),
                ownerRepository,
                businessRepository,
                configurationRepository,
                openingBalanceRepository,
                new CurrencyRegistry(),
                new MonetaryValidationHelper(),
                new DateValidationHelper(),
                categoryService,
                fixedClock
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @FunctionalInterface
    interface RepoInvocation {
        Object invoke(String methodName, Object[] args);
    }

    @SuppressWarnings("unchecked")
    private static <T> T proxyRepo(Class<T> iface, RepoInvocation handler) {
        return (T) Proxy.newProxyInstance(
                iface.getClassLoader(),
                new Class<?>[]{iface},
                (proxy, method, args) -> handler.invoke(method.getName(), args)
        );
    }

    private BusinessOnboardingRequest validRequest() {
        return new BusinessOnboardingRequest(
                "Mehta Traders",
                "Wholesale",
                "Jaipur",
                "INR",
                new BigDecimal("10000.00"),
                LocalDate.of(2026, 12, 1)
        );
    }

    @Test
    void mapsGenuineOwnerUniqueConstraintViolationToAlreadyOnboardedWithoutExtraPrecheck() {
        var hibernateCve = new ConstraintViolationException(
                "could not execute statement",
                new SQLException("Duplicate entry '42' for key 'businesses.uk_businesses_owner'", "23000", 1062),
                "businesses.uk_businesses_owner"
        );
        businessSaveException.set(new DataIntegrityViolationException("could not execute statement", hibernateCve));

        assertThatThrownBy(() -> onboardingService.completeOnboarding(validRequest()))
                .isInstanceOf(ExFlowException.class)
                .satisfies(ex -> {
                    ExFlowException flowEx = (ExFlowException) ex;
                    assertThat(flowEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(flowEx.getErrorCode()).isEqualTo("ALREADY_ONBOARDED");
                });

        assertThat(existsByOwnerCalled).isFalse();
        assertThat(configSaveCalled).isFalse();
        assertThat(openingSaveCalled).isFalse();
    }

    @Test
    void doesNotMapUnrelatedIntegrityViolationsToAlreadyOnboarded() {
        var unrelatedCve = new ConstraintViolationException(
                "could not execute statement",
                new SQLException("Check constraint 'chk_biz_config_currency_format' is violated.", "HY000", 3819),
                "chk_biz_config_currency_format"
        );
        DataIntegrityViolationException unrelatedViolation =
                new DataIntegrityViolationException("could not execute statement", unrelatedCve);
        configSaveException.set(unrelatedViolation);

        assertThatThrownBy(() -> onboardingService.completeOnboarding(validRequest()))
                .isSameAs(unrelatedViolation);

        assertThat(existsByOwnerCalled).isFalse();
        assertThat(openingSaveCalled).isFalse();
    }
}
