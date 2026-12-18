import { API_ENDPOINTS } from './apiConfig';
import type {
  CategoryResponse,
  CreateCategoryRequest,
  TransactionType,
} from './apiTypes';
import { httpClient } from './httpClient';

export const categoryService = {
  listCategories(
    type?: TransactionType,
    signal?: AbortSignal
  ): Promise<CategoryResponse[]> {
    return httpClient.get<CategoryResponse[]>(API_ENDPOINTS.categories.root, {
      auth: 'required',
      query: type ? { type } : undefined,
      signal,
    });
  },

  createCategory(
    payload: CreateCategoryRequest,
    signal?: AbortSignal
  ): Promise<CategoryResponse> {
    return httpClient.post<CategoryResponse>(
      API_ENDPOINTS.categories.root,
      payload,
      { auth: 'required', signal }
    );
  },
};
