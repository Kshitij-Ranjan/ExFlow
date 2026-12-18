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
@RequestMapping("/api/v1/payables")
public class PayableController {

    private final ObligationService obligationService;

    public PayableController(ObligationService obligationService) {
        this.obligationService = obligationService;
    }

    @GetMapping("/summary")
    public ResponseEntity<ObligationSummaryResponse> getSummary(
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.getSummary(SourceObligationType.PAYABLE, displayCurrency));
    }

    @GetMapping
    public ResponseEntity<ObligationPageResponse> listPayables(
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
                SourceObligationType.PAYABLE,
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

    @GetMapping("/{payableId}")
    public ResponseEntity<ObligationDetailResponse> getPayable(
            @PathVariable Long payableId,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.getDetail(
                SourceObligationType.PAYABLE,
                payableId,
                displayCurrency
        ));
    }

    @PostMapping
    public ResponseEntity<ObligationDetailResponse> createPayable(
            @Valid @RequestBody CreateObligationRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(obligationService.createObligation(SourceObligationType.PAYABLE, request));
    }

    @PatchMapping("/{payableId}")
    public ResponseEntity<ObligationDetailResponse> updatePayable(
            @PathVariable Long payableId,
            @Valid @RequestBody UpdateObligationRequest request
    ) {
        return ResponseEntity.ok(obligationService.updateObligation(
                SourceObligationType.PAYABLE,
                payableId,
                request
        ));
    }

    @GetMapping("/{payableId}/payments")
    public ResponseEntity<List<ObligationPaymentItemResponse>> listPayments(
            @PathVariable Long payableId,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(obligationService.listPayments(
                SourceObligationType.PAYABLE,
                payableId,
                displayCurrency
        ));
    }

    @PostMapping("/{payableId}/payments")
    public ResponseEntity<ObligationDetailResponse> recordPayment(
            @PathVariable Long payableId,
            @Valid @RequestBody RecordObligationPaymentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(obligationService.recordPayment(SourceObligationType.PAYABLE, payableId, request));
    }

    @PostMapping("/{payableId}/payments/{paymentId}/reverse")
    public ResponseEntity<ObligationDetailResponse> reversePayment(
            @PathVariable Long payableId,
            @PathVariable Long paymentId,
            @Valid @RequestBody ReverseObligationPaymentRequest request
    ) {
        return ResponseEntity.ok(obligationService.reversePayment(
                SourceObligationType.PAYABLE,
                payableId,
                paymentId,
                request
        ));
    }

    @PostMapping("/{payableId}/cancel")
    public ResponseEntity<ObligationDetailResponse> cancelPayable(
            @PathVariable Long payableId,
            @Valid @RequestBody(required = false) CancelObligationRequest request
    ) {
        return ResponseEntity.ok(obligationService.cancelObligation(
                SourceObligationType.PAYABLE,
                payableId,
                request
        ));
    }
}
