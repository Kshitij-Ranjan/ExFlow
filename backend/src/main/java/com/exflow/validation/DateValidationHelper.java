package com.exflow.validation;

import com.exflow.exception.ApiErrorResponse;
import com.exflow.exception.ExFlowException;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Validates UTC calendar dates and custom date ranges consistently across onboarding and transactions.
 */
@Component
public class DateValidationHelper {

    public void validatePastOrPresentUtc(
            LocalDate date,
            Clock utcClock,
            String errorCode,
            String fieldName,
            String message
    ) {
        LocalDate todayUtc = LocalDate.now(utcClock);
        if (date == null || date.isAfter(todayUtc)) {
            throw ExFlowException.badRequest(
                    errorCode,
                    message,
                    List.of(new ApiErrorResponse.FieldErrorDetail(
                            fieldName,
                            "Must be on or before current UTC date (" + todayUtc + ")."
                    ))
            );
        }
    }

    /**
     * Enforces mandatory startDate & endDate for {@code range=custom} and verifies {@code startDate <= endDate}.
     */
    public void validateCustomDateRange(LocalDate startDate, LocalDate endDate) {
        List<ApiErrorResponse.FieldErrorDetail> errors = new ArrayList<>();
        if (startDate == null) {
            errors.add(new ApiErrorResponse.FieldErrorDetail(
                    "startDate",
                    "startDate is required when range=custom."
            ));
        }
        if (endDate == null) {
            errors.add(new ApiErrorResponse.FieldErrorDetail(
                    "endDate",
                    "endDate is required when range=custom."
            ));
        }
        if (!errors.isEmpty()) {
            throw ExFlowException.badRequest(
                    "INVALID_DATE_RANGE",
                    "Both startDate and endDate are required when range=custom.",
                    errors
            );
        }
        if (startDate.isAfter(endDate)) {
            throw ExFlowException.badRequest(
                    "INVALID_DATE_RANGE",
                    "startDate cannot be later than endDate.",
                    List.of(
                            new ApiErrorResponse.FieldErrorDetail("startDate", "Must be on or before endDate."),
                            new ApiErrorResponse.FieldErrorDetail("endDate", "Must be on or after startDate.")
                    )
            );
        }
    }
}
