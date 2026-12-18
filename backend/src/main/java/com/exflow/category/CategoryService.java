package com.exflow.category;

import com.exflow.business.Business;
import com.exflow.business.BusinessService;
import com.exflow.common.finance.TransactionType;
import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class CategoryService {

    private static final String CATEGORY_UNIQUE_CONSTRAINT = "uk_category_biz_type_norm";

    private final BusinessService businessService;
    private final TransactionCategoryRepository categoryRepository;
    private final Clock utcClock;

    public CategoryService(
            BusinessService businessService,
            TransactionCategoryRepository categoryRepository,
            Clock utcClock
    ) {
        this.businessService = businessService;
        this.categoryRepository = categoryRepository;
        this.utcClock = utcClock;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> listCategories(String rawType) {
        Long businessId = businessService.requireOwnedWorkspace().business().getId();
        if (rawType == null || rawType.isBlank()) {
            return categoryRepository
                    .findByBusinessIdOrderByTypeAscSystemDefaultDescNameAscIdAsc(businessId)
                    .stream()
                    .map(CategoryResponse::from)
                    .toList();
        }

        TransactionType parsedType = parseTransactionType(rawType);
        return categoryRepository
                .findByBusinessIdAndTypeOrderBySystemDefaultDescNameAscIdAsc(businessId, parsedType)
                .stream()
                .map(CategoryResponse::from)
                .toList();
    }

    @Transactional
    public CategoryResponse createCategory(CreateCategoryRequest request) {
        Business business = businessService.requireOwnedWorkspace().business();
        String trimmedName = request.name().trim();
        String normalizedName = TransactionCategory.normalizeName(trimmedName);

        if (categoryRepository.existsByBusinessIdAndTypeAndNormalizedName(
                business.getId(), request.type(), normalizedName
        )) {
            throw ExFlowException.conflict(
                    "DUPLICATE_CATEGORY",
                    "A " + request.type().name() + " category named '" + trimmedName + "' already exists."
            );
        }

        try {
            TransactionCategory saved = categoryRepository.saveAndFlush(new TransactionCategory(
                    business,
                    trimmedName,
                    request.type(),
                    false,
                    Instant.now(utcClock)
            ));
            return CategoryResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            if (isDuplicateCategoryConstraintViolation(ex)) {
                throw ExFlowException.conflict(
                        "DUPLICATE_CATEGORY",
                        "A " + request.type().name() + " category named '" + trimmedName + "' already exists."
                );
            }
            throw ex;
        }
    }

    /**
     * Seeds the curated starter categories atomically inside the caller's onboarding transaction.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void seedDefaultCategoriesForBusiness(Business business, Instant seededAt) {
        if (categoryRepository.existsByBusinessId(business.getId())) {
            return;
        }
        List<TransactionCategory> starter = DefaultCategories.STARTER_CATEGORIES.stream()
                .map(spec -> new TransactionCategory(
                        business,
                        spec.name(),
                        spec.type(),
                        true,
                        seededAt
                ))
                .toList();
        categoryRepository.saveAllAndFlush(starter);
    }

    @Transactional(readOnly = true)
    public TransactionCategory requireOwnedCategory(Long categoryId, Long businessId) {
        return categoryRepository.findByIdAndBusinessId(categoryId, businessId)
                .orElseThrow(() -> ExFlowException.notFound(
                        "CATEGORY_NOT_FOUND",
                        "Transaction category could not be found in this business workspace."
                ));
    }

    private TransactionType parseTransactionType(String rawType) {
        try {
            return TransactionType.valueOf(rawType.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw ExFlowException.badRequest(
                    "INVALID_TRANSACTION_TYPE",
                    "Transaction type must be INCOME or EXPENSE.",
                    List.of(new ApiErrorResponse.FieldErrorDetail("type", "Must be INCOME or EXPENSE."))
            );
        }
    }

    private boolean isDuplicateCategoryConstraintViolation(DataIntegrityViolationException ex) {
        Throwable cursor = ex;
        while (cursor != null) {
            if (cursor instanceof ConstraintViolationException cve) {
                String constraintName = cve.getConstraintName();
                if (constraintName != null) {
                    String normalized = constraintName.toLowerCase(Locale.ROOT).trim();
                    if (normalized.equals(CATEGORY_UNIQUE_CONSTRAINT)
                            || normalized.endsWith("." + CATEGORY_UNIQUE_CONSTRAINT)) {
                        return true;
                    }
                }
            }
            String message = cursor.getMessage();
            if (message != null && message.toLowerCase(Locale.ROOT).contains(CATEGORY_UNIQUE_CONSTRAINT)) {
                return true;
            }
            cursor = cursor.getCause();
        }
        return false;
    }
}
