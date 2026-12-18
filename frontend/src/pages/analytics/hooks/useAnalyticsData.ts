import { useCallback, useEffect, useRef, useState } from 'react';
import { analyticsApi } from '../../../services/analyticsService';
import type { CurrencyCode } from '../../../types/dashboard';
import {
  mapAnalyticsApiError,
  mapAnalyticsCategoriesDto,
  mapAnalyticsOverviewDto,
  mapAnalyticsTrendsDto,
} from '../adapters/analyticsAdapter';
import type {
  AnalyticsFilterState,
  AnalyticsGroupByOption,
  AnalyticsRangePreset,
  AnalyticsWorkspaceData,
} from '../types/analytics';

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

const DEFAULT_FILTERS: AnalyticsFilterState = {
  range: 'this_month',
  startDate: '',
  endDate: '',
  groupBy: 'auto',
};

export interface UseAnalyticsDataOptions {
  readonly displayCurrency: CurrencyCode;
  readonly workspaceKey?: string;
}

export function useAnalyticsData({ displayCurrency, workspaceKey }: UseAnalyticsDataOptions) {
  const [filters, setFilters] = useState<AnalyticsFilterState>(DEFAULT_FILTERS);
  const [customRangeDraft, setCustomRangeDraft] = useState<{ startDate: string; endDate: string }>({
    startDate: '',
    endDate: '',
  });
  const [customValidationError, setCustomValidationError] = useState<string | null>(null);

  const [data, setData] = useState<AnalyticsWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestSeqRef.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  // Reset analytics state cleanly when authenticated workspace changes
  useEffect(() => {
    setFilters(DEFAULT_FILTERS);
    setCustomRangeDraft({ startDate: '', endDate: '' });
    setCustomValidationError(null);
    setData(null);
    setError(null);
  }, [workspaceKey]);

  const loadAnalytics = useCallback(
    async (
      activeFilters: AnalyticsFilterState,
      activeDisplayCurrency: CurrencyCode,
      hasExistingData: boolean
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const requestId = ++requestSeqRef.current;

      if (hasExistingData) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const baseQuery = {
        range: activeFilters.range,
        startDate: activeFilters.range === 'custom' ? activeFilters.startDate : undefined,
        endDate: activeFilters.range === 'custom' ? activeFilters.endDate : undefined,
        displayCurrency: activeDisplayCurrency,
      };

      try {
        const [overviewDto, trendsDto, categoriesDto] = await Promise.all([
          analyticsApi.getOverview(baseQuery, controller.signal),
          analyticsApi.getTrends(
            {
              ...baseQuery,
              groupBy: activeFilters.groupBy,
            },
            controller.signal
          ),
          analyticsApi.getCategoryBreakdown(baseQuery, controller.signal),
        ]);

        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestId !== requestSeqRef.current
        ) {
          return;
        }

        setData({
          overview: mapAnalyticsOverviewDto(overviewDto),
          trends: mapAnalyticsTrendsDto(trendsDto),
          categories: mapAnalyticsCategoriesDto(categoriesDto),
        });
      } catch (err) {
        if (
          !isMountedRef.current ||
          isAbortError(err) ||
          controller.signal.aborted ||
          requestId !== requestSeqRef.current
        ) {
          return;
        }
        setError(mapAnalyticsApiError(err).message);
      } finally {
        if (
          isMountedRef.current &&
          !controller.signal.aborted &&
          requestId === requestSeqRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  const hasDataRef = useRef(false);
  hasDataRef.current = data !== null;

  useEffect(() => {
    if (filters.range === 'custom' && (!filters.startDate || !filters.endDate)) {
      return;
    }
    void loadAnalytics(filters, displayCurrency, hasDataRef.current);
  }, [
    filters.range,
    filters.startDate,
    filters.endDate,
    filters.groupBy,
    displayCurrency,
    workspaceKey,
    loadAnalytics,
  ]);

  const selectRangePreset = useCallback((range: AnalyticsRangePreset) => {
    setCustomValidationError(null);
    if (range === 'custom') {
      setCustomRangeDraft((prev) => {
        if (prev.startDate && prev.endDate) {
          setFilters((curr) => ({
            ...curr,
            range: 'custom',
            startDate: prev.startDate,
            endDate: prev.endDate,
          }));
        } else {
          setFilters((curr) => ({ ...curr, range: 'custom' }));
        }
        return prev;
      });
      return;
    }
    setFilters((curr) => ({
      ...curr,
      range,
      startDate: '',
      endDate: '',
    }));
  }, []);

  const updateCustomDraft = useCallback((startDate: string, endDate: string) => {
    setCustomValidationError(null);
    setCustomRangeDraft({ startDate, endDate });
  }, []);

  const applyCustomRange = useCallback(() => {
    const start = customRangeDraft.startDate.trim();
    const end = customRangeDraft.endDate.trim();
    if (!start || !end) {
      setCustomValidationError('Please select both a start date and an end date.');
      return;
    }
    if (start > end) {
      setCustomValidationError('Start date cannot be later than end date.');
      return;
    }
    setCustomValidationError(null);
    setFilters((curr) => ({
      ...curr,
      range: 'custom',
      startDate: start,
      endDate: end,
    }));
  }, [customRangeDraft.endDate, customRangeDraft.startDate]);

  const setGroupBy = useCallback((groupBy: AnalyticsGroupByOption) => {
    setFilters((curr) => {
      if (curr.groupBy === groupBy) return curr;
      return { ...curr, groupBy };
    });
  }, []);

  const retry = useCallback(() => {
    if (filters.range === 'custom' && (!filters.startDate || !filters.endDate)) {
      return;
    }
    void loadAnalytics(filters, displayCurrency, data !== null);
  }, [data, displayCurrency, filters, loadAnalytics]);

  return {
    filters,
    customRangeDraft,
    customValidationError,
    data,
    loading,
    refreshing,
    error,
    selectRangePreset,
    updateCustomDraft,
    applyCustomRange,
    setGroupBy,
    retry,
  };
}
