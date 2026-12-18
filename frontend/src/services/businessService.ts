import { API_ENDPOINTS } from './apiConfig';
import type {
  BusinessConfigurationResponse,
  DisplayCurrencyPreferenceResponse,
  UpdateBusinessProfileRequest,
  UpdateDisplayCurrencyRequest,
} from './apiTypes';
import { httpClient } from './httpClient';

export const businessService = {
  getConfiguration(signal?: AbortSignal): Promise<BusinessConfigurationResponse> {
    return httpClient.get<BusinessConfigurationResponse>(
      API_ENDPOINTS.business.configuration,
      { auth: 'required', signal }
    );
  },

  updateProfile(
    payload: UpdateBusinessProfileRequest,
    signal?: AbortSignal
  ): Promise<BusinessConfigurationResponse> {
    return httpClient.patch<BusinessConfigurationResponse>(
      API_ENDPOINTS.business.profile,
      payload,
      { auth: 'required', signal }
    );
  },

  updateDisplayCurrency(
    payload: UpdateDisplayCurrencyRequest,
    signal?: AbortSignal
  ): Promise<DisplayCurrencyPreferenceResponse> {
    return httpClient.patch<DisplayCurrencyPreferenceResponse>(
      API_ENDPOINTS.business.displayCurrency,
      payload,
      { auth: 'required', signal }
    );
  },
};
