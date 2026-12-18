import { API_ENDPOINTS } from './apiConfig';
import type {
  CreateTransactionRequest,
  TransactionDetailResponse,
  TransactionPageResponse,
  TransactionQueryParams,
  UpdateTransactionRequest,
} from './apiTypes';
import { httpClient } from './httpClient';

/**
 * Spring Boot REST client for Transactions (`TXN-001`..`TXN-005`).
 */
export const transactionApi = {
  listTransactions(
    params?: TransactionQueryParams,
    signal?: AbortSignal
  ): Promise<TransactionPageResponse> {
    const query = params
      ? {
          search: params.search?.trim() ? params.search.trim() : undefined,
          type: params.type,
          categoryId: params.categoryId,
          range: params.range,
          startDate: params.startDate,
          endDate: params.endDate,
          sort: params.sort,
          dir: params.dir,
          page: params.page,
          size: params.size,
          displayCurrency: params.displayCurrency,
        }
      : undefined;

    return httpClient.get<TransactionPageResponse>(API_ENDPOINTS.transactions.root, {
      auth: 'required',
      query,
      signal,
    });
  },

  getTransaction(
    transactionId: number | string,
    displayCurrency?: TransactionQueryParams['displayCurrency'],
    signal?: AbortSignal
  ): Promise<TransactionDetailResponse> {
    return httpClient.get<TransactionDetailResponse>(
      API_ENDPOINTS.transactions.byId(transactionId),
      {
        auth: 'required',
        query: displayCurrency ? { displayCurrency } : undefined,
        signal,
      }
    );
  },

  createTransaction(
    payload: CreateTransactionRequest,
    signal?: AbortSignal
  ): Promise<TransactionDetailResponse> {
    return httpClient.post<TransactionDetailResponse>(
      API_ENDPOINTS.transactions.root,
      payload,
      { auth: 'required', signal }
    );
  },

  updateTransaction(
    transactionId: number | string,
    payload: UpdateTransactionRequest,
    signal?: AbortSignal
  ): Promise<TransactionDetailResponse> {
    return httpClient.put<TransactionDetailResponse>(
      API_ENDPOINTS.transactions.byId(transactionId),
      payload,
      { auth: 'required', signal }
    );
  },

  deleteTransaction(
    transactionId: number | string,
    signal?: AbortSignal
  ): Promise<void> {
    return httpClient.delete<void>(API_ENDPOINTS.transactions.byId(transactionId), {
      auth: 'required',
      signal,
    });
  },
};
