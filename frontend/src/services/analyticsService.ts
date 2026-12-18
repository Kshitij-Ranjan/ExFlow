import { API_ENDPOINTS } from './apiConfig';
import type {
  AnalyticsCategoryBreakdownResponse,
  AnalyticsOverviewResponse,
  AnalyticsQueryParams,
  AnalyticsTrendsQueryParams,
  AnalyticsTrendsResponse,
} from './apiTypes';
import { httpClient } from './httpClient';

/**
 * Spring Boot REST client for Expense Analytics (`ANA-001`..`ANA-003`).
 */
export const analyticsApi = {
  getOverview(
    params?: AnalyticsQueryParams,
    signal?: AbortSignal
  ): Promise<AnalyticsOverviewResponse> {
    return httpClient.get<AnalyticsOverviewResponse>(API_ENDPOINTS.analytics.overview, {
      auth: 'required',
      query: params
        ? {
            range: params.range,
            startDate: params.startDate,
            endDate: params.endDate,
            displayCurrency: params.displayCurrency,
          }
        : undefined,
      signal,
    });
  },

  getTrends(
    params?: AnalyticsTrendsQueryParams,
    signal?: AbortSignal
  ): Promise<AnalyticsTrendsResponse> {
    return httpClient.get<AnalyticsTrendsResponse>(API_ENDPOINTS.analytics.trends, {
      auth: 'required',
      query: params
        ? {
            range: params.range,
            startDate: params.startDate,
            endDate: params.endDate,
            groupBy: params.groupBy,
            displayCurrency: params.displayCurrency,
          }
        : undefined,
      signal,
    });
  },

  getCategoryBreakdown(
    params?: AnalyticsQueryParams,
    signal?: AbortSignal
  ): Promise<AnalyticsCategoryBreakdownResponse> {
    return httpClient.get<AnalyticsCategoryBreakdownResponse>(API_ENDPOINTS.analytics.categories, {
      auth: 'required',
      query: params
        ? {
            range: params.range,
            startDate: params.startDate,
            endDate: params.endDate,
            displayCurrency: params.displayCurrency,
          }
        : undefined,
      signal,
    });
  },
};
