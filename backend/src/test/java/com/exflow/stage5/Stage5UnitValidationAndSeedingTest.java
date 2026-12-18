package com.exflow.stage5;

import com.exflow.business.Business;
import com.exflow.business.BusinessConfigurationRepository;
import com.exflow.business.BusinessRepository;
import com.exflow.business.BusinessService;
import com.exflow.business.OpeningBalanceRepository;
import com.exflow.category.CategoryService;
import com.exflow.category.CreateCategoryRequest;
import com.exflow.category.DefaultCategories;
import com.exflow.category.TransactionCategory;
import com.exflow.category.TransactionCategoryRepository;
import com.exflow.common.currency.CurrencyRegistry;
import com.exflow.common.currency.DisplayCurrencyResolver;
import com.exflow.common.finance.TransactionType;
import com.exflow.onboarding.BusinessOnboardingRequest;
import com.exflow.onboarding.OnboardingService;
import com.exflow.owner.Owner;
import com.exflow.owner.OwnerRepository;
import com.exflow.security.AuthenticatedOwnerPrincipal;
import com.exflow.security.CurrentOwnerAccessor;
import com.exflow.transaction.CreateTransactionRequest;
import com.exflow.validation.DateValidationHelper;
import com.exflow.validation.MonetaryValidationHelper;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class Stage5UnitValidationAndSeedingTest {

    private final Clock fixedClock = Clock.fixed(Instant.parse("2026-12-15T12:00:00Z"), ZoneOffset.UTC);

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void validatesCategoryAndTransactionRequestTrimmingAndConstraints() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();

            CreateCategoryRequest trimmedCat = new CreateCategoryRequest("  Packaging Rebates  ", TransactionType.INCOME);
            assertThat(trimmedCat.name()).isEqualTo("Packaging Rebates");
            assertThat(validator.validate(trimmedCat)).isEmpty();

            assertThat(validator.validate(new CreateCategoryRequest("   ", TransactionType.EXPENSE))).hasSize(1);
            assertThat(validator.validate(new CreateCategoryRequest("A".repeat(61), TransactionType.EXPENSE))).hasSize(1);

            CreateTransactionRequest validTx = new CreateTransactionRequest(
                    TransactionType.EXPENSE,
                    "  Cloud Hosting  ",
                    5L,
                    LocalDate.of(2026, 12, 15),
                    new BigDecimal("149.00"),
                    "USD",
                    new BigDecimal("84.65"),
                    null, null, null
            );
            assertThat(validTx.description()).isEqualTo("Cloud Hosting");
            assertThat(validator.validate(validTx)).isEmpty();

            CreateTransactionRequest invalidTx = new CreateTransactionRequest(
                    TransactionType.INCOME,
                    "   ",
                    5L,
                    LocalDate.of(2026, 12, 15),
                    new BigDecimal("100.00"),
                    "XYZ",
                    null,
                    null, null, null
            );
            assertThat(validator.validate(invalidTx)).hasSize(2);
        }
    }

    @Test
    void starterCategorySeedingIsConsistentIdempotentAndPropagatesFailuresForAtomicRollback() {
        List<TransactionCategory> captured = new ArrayList<>();
        AtomicBoolean alreadySeeded = new AtomicBoolean(false);
        AtomicBoolean failSeeding = new AtomicBoolean(false);

        Owner owner = new Owner("Aarav Mehta", "aarav@exflow.test", "$2a$10$hash", Instant.now(fixedClock));
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                new AuthenticatedOwnerPrincipal(11L, "aarav@exflow.test"),
                null,
                List.of()
        ));

        OwnerRepository ownerRepo = proxyRepo(OwnerRepository.class, (m, args) -> {
            if ("findById".equals(m)) return Optional.of(owner);
            throw new UnsupportedOperationException(m);
        });
        BusinessRepository bizRepo = proxyRepo(BusinessRepository.class, (m, args) -> {
            if ("saveAndFlush".equals(m)) return args[0];
            throw new UnsupportedOperationException(m);
        });
        BusinessConfigurationRepository cfgRepo = proxyRepo(BusinessConfigurationRepository.class, (m, args) -> {
            if ("saveAndFlush".equals(m)) return args[0];
            throw new UnsupportedOperationException(m);
        });
        OpeningBalanceRepository openingRepo = proxyRepo(OpeningBalanceRepository.class, (m, args) -> {
            if ("saveAndFlush".equals(m)) return args[0];
            throw new UnsupportedOperationException(m);
        });
        @SuppressWarnings("unchecked")
        TransactionCategoryRepository catRepo = proxyRepo(TransactionCategoryRepository.class, (m, args) -> {
            if ("existsByBusinessId".equals(m)) return alreadySeeded.get();
            if ("saveAllAndFlush".equals(m)) {
                if (failSeeding.get()) {
                    throw new IllegalStateException("Simulated seeding persistence failure");
                }
                List<TransactionCategory> list = (List<TransactionCategory>) args[0];
                captured.addAll(list);
                return list;
            }
            throw new UnsupportedOperationException(m);
        });

        CategoryService categoryService = new CategoryService(
                new BusinessService(
                        new CurrentOwnerAccessor(), bizRepo, cfgRepo, openingRepo,
                        new CurrencyRegistry(),
                        new DisplayCurrencyResolver(new CurrencyRegistry(), (b, t) -> Optional.empty()),
                        fixedClock
                ),
                catRepo,
                fixedClock
        );

        OnboardingService onboardingService = new OnboardingService(
                new CurrentOwnerAccessor(),
                ownerRepo,
                bizRepo,
                cfgRepo,
                openingRepo,
                new CurrencyRegistry(),
                new MonetaryValidationHelper(),
                new DateValidationHelper(),
                categoryService,
                fixedClock
        );

        BusinessOnboardingRequest req = new BusinessOnboardingRequest(
                "Mehta Traders", "Wholesale", "Jaipur", "INR",
                new BigDecimal("10000.00"), LocalDate.of(2026, 12, 1)
        );
        onboardingService.completeOnboarding(req);

        assertThat(captured).hasSize(DefaultCategories.STARTER_CATEGORIES.size());
        assertThat(captured).allMatch(TransactionCategory::isSystemDefault);
        assertThat(captured.stream().filter(c -> c.getType() == TransactionType.INCOME).count()).isEqualTo(4);
        assertThat(captured.stream().filter(c -> c.getType() == TransactionType.EXPENSE).count()).isEqualTo(7);

        // Idempotency guard avoids duplicate inserts when categories already exist
        captured.clear();
        alreadySeeded.set(true);
        categoryService.seedDefaultCategoriesForBusiness(
                new Business(owner, "Mehta Traders", "Wholesale", "Jaipur", Instant.now(fixedClock)),
                Instant.now(fixedClock)
        );
        assertThat(captured).isEmpty();

        // Failure during seeding propagates so @Transactional onboarding rolls back atomically
        alreadySeeded.set(false);
        failSeeding.set(true);
        assertThatThrownBy(() -> onboardingService.completeOnboarding(req))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Simulated seeding persistence failure");
    }

    @FunctionalInterface
    interface RepoInvocation {
        Object invoke(String method, Object[] args);
    }

    @SuppressWarnings("unchecked")
    private static <T> T proxyRepo(Class<T> iface, RepoInvocation handler) {
        return (T) Proxy.newProxyInstance(
                iface.getClassLoader(),
                new Class<?>[]{iface},
                (proxy, method, args) -> handler.invoke(method.getName(), args)
        );
    }
}
