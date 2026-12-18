import { API_ENDPOINTS } from './apiConfig';
import type { BusinessOnboardingRequest, OnboardingResponse } from './apiTypes';
import { httpClient } from './httpClient';

export const onboardingService = {
  completeOnboarding(
    payload: BusinessOnboardingRequest,
    signal?: AbortSignal
  ): Promise<OnboardingResponse> {
    return httpClient.post<OnboardingResponse>(
      API_ENDPOINTS.onboarding.business,
      payload,
      { auth: 'required', signal }
    );
  },
};
