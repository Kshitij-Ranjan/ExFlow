package com.exflow.obligation;

import com.exflow.obligation.ObligationDtos.ObligationDetailResponse;
import com.exflow.obligation.ObligationDtos.ObligationPageResponse;
import com.exflow.obligation.ObligationDtos.ObligationPaymentItemResponse;
import com.exflow.obligation.ObligationDtos.ObligationSummaryResponse;
import com.exflow.transaction.SourceObligationType;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/receivables")
public class ReceivableController {

    private final ObligationService obligationService;

    public ReceivableController(ObligationService obligationService) {
        this.obligationService = obligationService;
    }

    @GetMapping("/summary")
    public ResponseEntity<ObligationSummaryResponse> getSummary(
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.getSummary(SourceObligationType.RECEIVABLE, displayCurrency));
    }

    @GetMapping
    public ResponseEntity<ObligationPageResponse> listReceivables(
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "ALL") String status,
            @RequestParam(required = false, defaultValue = "false") boolean overdueOnly,
            @RequestParam(required = false, defaultValue = "all_time") String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false, defaultValue = "dueDate") String sort,
            @RequestParam(required = false, defaultValue = "asc") String dir,
            @RequestParam(required = false, defaultValue = "1") int page,
            @RequestParam(required = false, defaultValue = "20") int size,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.listObligations(
                SourceObligationType.RECEIVABLE,
                search,
                status,
                overdueOnly,
                range,
                startDate,
                endDate,
                sort,
                dir,
                page,
                size,
                displayCurrency
        ));
    }

    @GetMapping("/{receivableId}")
    public ResponseEntity<ObligationDetailResponse> getReceivable(
            @PathVariable Long receivableId,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.getDetail(
                SourceObligationType.RECEIVABLE,
                receivableId,
                displayCurrency
        ));
    }

    @PostMapping
    public ResponseEntity<ObligationDetailResponse> createReceivable(
            @Valid @RequestBody CreateObligationRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(obligationService.createObligation(SourceObligationType.RECEIVABLE, request));
    }

    @PatchMapping("/{receivableId}")
    public ResponseEntity<ObligationDetailResponse> updateReceivable(
            @PathVariable Long receivableId,
            @Valid @RequestBody UpdateObligationRequest request
    ) {
        return ResponseEntity.ok(obligationService.updateObligation(
                SourceObligationType.RECEIVABLE,
                receivableId,
                request
        ));
    }

    @GetMapping("/{receivableId}/payments")
    public ResponseEntity<List<ObligationPaymentItemResponse>> listPayments(
            @PathVariable Long receivableId,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.listPayments(
                SourceObligationType.RECEIVABLE,
                receivableId,
                displayCurrency
        ));
    }

    @PostMapping("/{receivableId}/payments")
    public ResponseEntity<ObligationDetailResponse> recordPayment(
            @PathVariable Long receivableId,
            @Valid @RequestBody RecordObligationPaymentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(obligationService.recordPayment(SourceObligationType.RECEIVABLE, receivableId, request));
    }

    @PostMapping("/{receivableId}/payments/{paymentId}/reverse")
    public ResponseEntity<ObligationDetailResponse> reversePayment(
            @PathVariable Long receivableId,
            @PathVariable Long paymentId,
            @Valid @RequestBody ReverseObligationPaymentRequest request
    ) {
        return ResponseEntity.ok(obligationService.reversePayment(
                SourceObligationType.RECEIVABLE,
                receivableId,
                paymentId,
                request
        ));
    }

    @PostMapping("/{receivableId}/cancel")
    public ResponseEntity<ObligationDetailResponse> cancelReceivable(
            @PathVariable Long receivableId,
            @Valid @RequestBody(required = false) CancelObligationRequest request
    ) {
        return ResponseEntity.ok(obligationService.cancelObligation(
                SourceObligationType.RECEIVABLE,
                receivableId,
                request
        ));
    }
}
