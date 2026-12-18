import { API_ENDPOINTS } from './apiConfig';
import type {
  ChangePasswordRequest,
  ChangePasswordResponse,
  OwnerProfileResponse,
  UpdateOwnerProfileRequest,
} from './apiTypes';
import { httpClient } from './httpClient';

export const ownerService = {
  getCurrentOwner(signal?: AbortSignal): Promise<OwnerProfileResponse> {
    return httpClient.get<OwnerProfileResponse>(API_ENDPOINTS.owner.me, {
      auth: 'required',
      signal,
    });
  },

  updateProfile(
    payload: UpdateOwnerProfileRequest,
    signal?: AbortSignal
  ): Promise<OwnerProfileResponse> {
    return httpClient.patch<OwnerProfileResponse>(API_ENDPOINTS.owner.me, payload, {
      auth: 'required',
      signal,
    });
  },

  changePassword(
    payload: ChangePasswordRequest,
    signal?: AbortSignal
  ): Promise<ChangePasswordResponse> {
    return httpClient.post<ChangePasswordResponse>(API_ENDPOINTS.owner.password, payload, {
      auth: 'required',
      signal,
    });
  },
};
