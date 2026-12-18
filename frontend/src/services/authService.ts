import { API_ENDPOINTS } from './apiConfig';
import type { AuthResponse, LoginRequest, RegisterRequest } from './apiTypes';
import { authTokenStore } from './authTokenStore';
import { httpClient } from './httpClient';

export const authService = {
  async register(payload: RegisterRequest, signal?: AbortSignal): Promise<AuthResponse> {
    const response = await httpClient.post<AuthResponse>(
      API_ENDPOINTS.auth.register,
      payload,
      { auth: 'public', signal }
    );
    authTokenStore.setToken(response.accessToken, response.expiresInSeconds);
    return response;
  },

  async login(payload: LoginRequest, signal?: AbortSignal): Promise<AuthResponse> {
    const response = await httpClient.post<AuthResponse>(
      API_ENDPOINTS.auth.login,
      payload,
      { auth: 'public', signal }
    );
    authTokenStore.setToken(response.accessToken, response.expiresInSeconds);
    return response;
  },

  clearSession(): void {
    authTokenStore.clear();
  },
};
