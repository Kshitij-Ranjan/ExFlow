import { API_ENDPOINTS } from './apiConfig';
import type { BaseSelectableCurrency, DashboardSummaryResponse } from './apiTypes';
import { httpClient } from './httpClient';

/**
 * Spring Boot REST boundary for Dashboard Welcome Summary (`DASH-001`).
 */
export const dashboardApi = {
  getSummary(
    displayCurrency?: BaseSelectableCurrency,
    signal?: AbortSignal
  ): Promise<DashboardSummaryResponse> {
    return httpClient.get<DashboardSummaryResponse>(API_ENDPOINTS.dashboard.summary, {
      auth: 'required',
      query: displayCurrency ? { displayCurrency } : undefined,
      signal,
    });
  },
};
