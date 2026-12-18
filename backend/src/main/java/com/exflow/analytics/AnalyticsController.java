package com.exflow.analytics;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/overview")
    public ResponseEntity<AnalyticsOverviewResponse> getOverview(
            @RequestParam(required = false) String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(analyticsService.getOverview(
                range,
                startDate,
                endDate,
                displayCurrency
        ));
    }

    @GetMapping("/trends")
    public ResponseEntity<AnalyticsTrendsResponse> getTrends(
            @RequestParam(required = false) String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false, defaultValue = "auto") String groupBy,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(analyticsService.getTrends(
                range,
                startDate,
                endDate,
                groupBy,
                displayCurrency
        ));
    }

    @GetMapping("/categories")
    public ResponseEntity<AnalyticsCategoryBreakdownResponse> getCategoryBreakdown(
            @RequestParam(required = false) String range,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String displayCurrency
    ) {
        return ResponseEntity.ok(analyticsService.getCategoryBreakdown(
                range,
                startDate,
                endDate,
                displayCurrency
        ));
    }
}
