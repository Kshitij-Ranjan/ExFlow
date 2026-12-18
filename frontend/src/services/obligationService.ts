import { API_ENDPOINTS } from './apiConfig';
import type {
  CancelObligationRequest,
  CreateObligationRequest,
  ObligationDetailResponse,
  ObligationPageResponse,
  ObligationPaymentItemResponse,
  ObligationQueryParams,
  ObligationSummaryResponse,
  RecordObligationPaymentRequest,
  ReverseObligationPaymentRequest,
  SourceObligationType,
  UpdateObligationRequest,
} from './apiTypes';
import { httpClient } from './httpClient';

function routesFor(type: SourceObligationType) {
  return type === 'RECEIVABLE' ? API_ENDPOINTS.receivables : API_ENDPOINTS.payables;
}

/**
 * Spring Boot REST client for Receivables & Payables (`REC-001`..`REC-009`, `PAY-001`..`PAY-009`).
 */
export const obligationApi = {
  getSummary(
    type: SourceObligationType,
    displayCurrency?: ObligationQueryParams['displayCurrency'],
    signal?: AbortSignal
  ): Promise<ObligationSummaryResponse> {
    return httpClient.get<ObligationSummaryResponse>(routesFor(type).summary, {
      auth: 'required',
      query: displayCurrency ? { displayCurrency } : undefined,
      signal,
    });
  },

  listObligations(
    type: SourceObligationType,
    params?: ObligationQueryParams,
    signal?: AbortSignal
  ): Promise<ObligationPageResponse> {
    return httpClient.get<ObligationPageResponse>(routesFor(type).root, {
      auth: 'required',
      query: params
        ? {
            search: params.search?.trim() ? params.search.trim() : undefined,
            status: params.status,
            overdueOnly: params.overdueOnly ? true : undefined,
            range: params.range,
            startDate: params.startDate,
            endDate: params.endDate,
            sort: params.sort,
            dir: params.dir,
            page: params.page,
            size: params.size,
            displayCurrency: params.displayCurrency,
          }
        : undefined,
      signal,
    });
  },

  getDetail(
    type: SourceObligationType,
    id: number | string,
    displayCurrency?: ObligationQueryParams['displayCurrency'],
    signal?: AbortSignal
  ): Promise<ObligationDetailResponse> {
    return httpClient.get<ObligationDetailResponse>(routesFor(type).byId(id), {
      auth: 'required',
      query: displayCurrency ? { displayCurrency } : undefined,
      signal,
    });
  },

  listPayments(
    type: SourceObligationType,
    id: number | string,
    displayCurrency?: ObligationQueryParams['displayCurrency'],
    signal?: AbortSignal
  ): Promise<ObligationPaymentItemResponse[]> {
    return httpClient.get<ObligationPaymentItemResponse[]>(routesFor(type).payments(id), {
      auth: 'required',
      query: displayCurrency ? { displayCurrency } : undefined,
      signal,
    });
  },

  createObligation(
    type: SourceObligationType,
    payload: CreateObligationRequest,
    signal?: AbortSignal
  ): Promise<ObligationDetailResponse> {
    return httpClient.post<ObligationDetailResponse>(routesFor(type).root, payload, {
      auth: 'required',
      signal,
    });
  },

  updateObligation(
    type: SourceObligationType,
    id: number | string,
    payload: UpdateObligationRequest,
    signal?: AbortSignal
  ): Promise<ObligationDetailResponse> {
    return httpClient.patch<ObligationDetailResponse>(routesFor(type).byId(id), payload, {
      auth: 'required',
      signal,
    });
  },

  recordPayment(
    type: SourceObligationType,
    id: number | string,
    payload: RecordObligationPaymentRequest,
    signal?: AbortSignal
  ): Promise<ObligationDetailResponse> {
    return httpClient.post<ObligationDetailResponse>(routesFor(type).payments(id), payload, {
      auth: 'required',
      signal,
    });
  },

  reversePayment(
    type: SourceObligationType,
    id: number | string,
    paymentId: number | string,
    payload: ReverseObligationPaymentRequest,
    signal?: AbortSignal
  ): Promise<ObligationDetailResponse> {
    return httpClient.post<ObligationDetailResponse>(
      routesFor(type).reversePayment(id, paymentId),
      payload,
      { auth: 'required', signal }
    );
  },

  cancelObligation(
    type: SourceObligationType,
    id: number | string,
    payload?: CancelObligationRequest,
    signal?: AbortSignal
  ): Promise<ObligationDetailResponse> {
    return httpClient.post<ObligationDetailResponse>(
      routesFor(type).cancel(id),
      payload ?? {},
      { auth: 'required', signal }
    );
  },
};
