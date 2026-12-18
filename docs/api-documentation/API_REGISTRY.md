# ExFlow — Central API Registry

This document is the single authoritative source of truth for all backend REST API endpoints in **ExFlow** and their corresponding frontend consumers.

## Registry Governance Rules

1. **No Undocumented Endpoints:** Every endpoint introduced in the backend must be recorded here before or alongside implementation.
2. **Synchronized Updates:** Any change to method, path, headers, parameters, request/response payloads, or status codes must be reflected here and across affected backend/frontend files.
3. **Deprecation Policy:** Deprecated endpoints must be marked `DEPRECATED` with their replacement documented rather than deleted immediately.
4. **Integration Gate:** An endpoint is only marked `Integrated` once both backend implementation and frontend service/UI consumption are verified.

---

## Global API & Financial Conventions

- **Timezone & Dates:** All persistence timestamps use UTC (`ISO-8601`). Calendar dates (`date`, `asOfDate`, `startDate`, `endDate`) use pure calendar dates (`YYYY-MM-DD`, `LocalDate`). Today's business date resolves via injectable UTC `Clock`.
- **Base vs. Foreign Currency Scopes:**
  - Business Base / Display currencies (`baseSelectable = true`): `INR`, `USD`, `EUR`, `GBP`, `SGD`, `AED`.
  - Transaction `originalCurrency` (`transactionSelectable = true`): full curated active ISO 4217 currency registry (`CurrencyRegistry`), validated with currency-aware minor-unit precision (e.g., `0` for `JPY`, `2` for `INR`/`USD`, `3` for `KWD`).
- **Display Currency Policy (Option 3):** Unavailable-by-default until an approved rate provider exists. When `displayCurrency != baseCurrency` without an approved provider, stored Base Currency values are returned with `status = "UNAVAILABLE"`.
- **Monetary Precision:** Financial values are transmitted as plain decimal numbers/strings matching server `BigDecimal` calculations (`RoundingMode.HALF_UP`). Clients never submit converted base amounts.
- **Currency & Validation Error Codes:** Unsupported currency values map consistently to domain-specific `400 Bad Request` codes (`UNSUPPORTED_BASE_CURRENCY`, `UNSUPPORTED_DISPLAY_CURRENCY`, `UNSUPPORTED_TRANSACTION_CURRENCY`), while missing, blank, or general field validation failures return `VALIDATION_ERROR` and malformed JSON returns `MALFORMED_REQUEST`.
- **Standard HTTP Errors:** Unknown endpoints return `404 RESOURCE_NOT_FOUND`, unsupported HTTP methods return `405 METHOD_NOT_ALLOWED`, and unsupported request media types return `415 UNSUPPORTED_MEDIA_TYPE`.
- **Standard Error Envelope (`ApiErrorResponse`):**
  ```json
  {
    "timestamp": "2026-12-15T14:55:00Z",
    "status": 400,
    "errorCode": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "path": "/api/v1/transactions",
    "fieldErrors": [{ "field": "originalAmount", "message": "Must be positive." }]
  }
  ```

---

## Required API Entry Template

Every registered endpoint documents all 16 required fields:
1. **API ID** | 2. **API Name** | 3. **HTTP Method** | 4. **Endpoint URL** | 5. **Purpose & Description** | 6. **Authentication Requirement** | 7. **Required Request Headers** | 8. **Request Parameters** | 9. **Request Body Structure** | 10. **Expected Response Structure** | 11. **Possible HTTP Status Codes** | 12. **Backend Controller Location** | 13. **Backend Service Location** | 14. **Frontend Service / API Client Location** | 15. **Frontend Component / Page Consumer** | 16. **Current Implementation Status**

---

## Registered Endpoints

### AUTH-001 — Register Business Owner

| Field | Specification |
|---|---|
| **1. API ID** | `AUTH-001` |
| **2. API Name** | Register Business Owner |
| **3. HTTP Method** | `POST` |
| **4. Endpoint URL** | `/api/v1/auth/register` |
| **5. Purpose & Description** | Creates a new business owner account with hashed credentials (`BCrypt`) and issues a stateless JWT access token with initial onboarding status (`onboarded: false`). |
| **6. Authentication Requirement** | `Public` |
| **7. Required Request Headers** | `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `RegisterRequest`: `fullName` (required, max 120), `email` (required valid email, unique, max 190), `password` (required, min 8 chars).<br>`{"fullName":"Aarav Mehta","email":"aarav@mehtatraders.example","password":"********"}` |
| **10. Expected Response Structure** | `AuthResponse`: `accessToken`, `tokenType` (`Bearer`), `expiresInSeconds`, `owner` (`id`, `fullName`, `email`, `onboarded`, `business: null`).<br>`{"accessToken":"<jwt>","tokenType":"Bearer","expiresInSeconds":86400,"owner":{"id":1,"fullName":"Aarav Mehta","email":"aarav@mehtatraders.example","onboarded":false,"business":null}}` |
| **11. Possible HTTP Status Codes** | `201 Created`, `400 Bad Request` (`VALIDATION_ERROR`), `409 Conflict` (`EMAIL_ALREADY_EXISTS`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.auth.AuthController#register` |
| **13. Backend Service Location** | `com.exflow.auth.AuthService#register` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/authService.ts#register` *(planned)* |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/auth/RegisterPage.tsx` *(planned)* |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### AUTH-002 — Authenticate Business Owner

| Field | Specification |
|---|---|
| **1. API ID** | `AUTH-002` |
| **2. API Name** | Authenticate Business Owner |
| **3. HTTP Method** | `POST` |
| **4. Endpoint URL** | `/api/v1/auth/login` |
| **5. Purpose & Description** | Verifies owner credentials against stored `BCrypt` hash and issues a signed JWT plus owner/business onboarding profile. |
| **6. Authentication Requirement** | `Public` |
| **7. Required Request Headers** | `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `LoginRequest`: `email` (required valid email), `password` (required non-blank).<br>`{"email":"aarav@mehtatraders.example","password":"********"}` |
| **10. Expected Response Structure** | `AuthResponse`: `{accessToken, tokenType, expiresInSeconds, owner}` (`OwnerProfileResponse`).<br>`{"accessToken":"<jwt>","tokenType":"Bearer","expiresInSeconds":86400,"owner":{"id":1,"fullName":"Aarav Mehta","email":"aarav@mehtatraders.example","onboarded":true,"business":{"id":10,"businessName":"Mehta Wholesale Traders","businessType":"Wholesale & Distribution","location":"Jaipur, India","baseCurrency":"INR","displayCurrency":"INR"}}}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`VALIDATION_ERROR`), `401 Unauthorized` (`INVALID_CREDENTIALS`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.auth.AuthController#login` |
| **13. Backend Service Location** | `com.exflow.auth.AuthService#login` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/authService.ts#login` *(planned)* |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/auth/LoginPage.tsx` *(planned)* |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### OWN-001 — Get Authenticated Owner Profile

| Field | Specification |
|---|---|
| **1. API ID** | `OWN-001` |
| **2. API Name** | Get Authenticated Owner Profile |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/owner/me` |
| **5. Purpose & Description** | Returns the authenticated owner's profile, onboarding flag, and V1 business workspace summary resolved exclusively from the verified JWT principal. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `OwnerProfileResponse`: `{"id":1,"fullName":"Aarav Mehta","email":"aarav@mehtatraders.example","onboarded":true,"business":{"id":10,"businessName":"Mehta Wholesale Traders","businessType":"Wholesale & Distribution","location":"Jaipur, India","baseCurrency":"INR","displayCurrency":"INR"}}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `401 Unauthorized`, `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.owner.OwnerController#getProfile` |
| **13. Backend Service Location** | `com.exflow.owner.OwnerService#getProfile` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/ownerService.ts#getCurrentOwner` |
| **15. Frontend Component / Page Consumer** | `frontend/src/contexts/AuthContext.tsx`, `Sidebar.tsx`, `SettingsPage.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### OWN-002 — Update Authenticated Owner Profile

| Field | Specification |
|---|---|
| **1. API ID** | `OWN-002` |
| **2. API Name** | Update Authenticated Owner Profile |
| **3. HTTP Method** | `PATCH` |
| **4. Endpoint URL** | `/api/v1/owner/me` |
| **5. Purpose & Description** | Updates the authenticated owner's `fullName` resolved exclusively from the verified JWT principal. Email cannot be changed through this endpoint. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `UpdateOwnerProfileRequest`: `{"fullName":"Aarav Mehta"}` (`fullName` required, trimmed max 120). |
| **10. Expected Response Structure** | `OwnerProfileResponse`: updated profile with existing `email`, `onboarded`, and `business` summary. |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`VALIDATION_ERROR`), `401 Unauthorized`, `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.owner.OwnerController#updateProfile` |
| **13. Backend Service Location** | `com.exflow.owner.OwnerService#updateProfile` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/ownerService.ts#updateProfile` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/settings/SettingsPage.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### OWN-003 — Change Owner Password

| Field | Specification |
|---|---|
| **1. API ID** | `OWN-003` |
| **2. API Name** | Change Owner Password |
| **3. HTTP Method** | `POST` |
| **4. Endpoint URL** | `/api/v1/owner/password` |
| **5. Purpose & Description** | Verifies current password using BCrypt, validates policy (`8..100`) and confirmation match, and stores a newly BCrypt-hashed password. Never returns password hashes. Existing stateless JWT sessions remain valid until expiry (`exp`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `ChangePasswordRequest`: `currentPassword` (required), `newPassword` (`8..100`), `confirmPassword` (required, must match). |
| **10. Expected Response Structure** | `ChangePasswordResponse`: `{"updatedAt":"2026-12-17T15:00:00Z","message":"Password updated successfully.","sessionPolicy":"ExFlow V1 uses stateless JWT tokens; existing sessions in other tabs or devices remain valid until token expiration."}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`INVALID_CURRENT_PASSWORD`, `PASSWORD_CONFIRMATION_MISMATCH`, `VALIDATION_ERROR`), `401 Unauthorized`, `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.owner.OwnerController#changePassword` |
| **13. Backend Service Location** | `com.exflow.owner.OwnerService#changePassword` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/ownerService.ts#changePassword` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/settings/SettingsPage.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### ONB-001 — Complete Business Onboarding

| Field | Specification |
|---|---|
| **1. API ID** | `ONB-001` |
| **2. API Name** | Complete Business Onboarding |
| **3. HTTP Method** | `POST` |
| **4. Endpoint URL** | `/api/v1/onboarding/business` |
| **5. Purpose & Description** | Atomically creates the owner's single V1 business workspace, immutable `baseCurrency` (with `displayCurrency` initialized to `baseCurrency`), mandatory signed `openingBalance` (`currency = baseCurrency`, `openingBalanceDate <= todayUtc`), and the 11 starter business categories (`4 INCOME`, `7 EXPENSE`, `isSystemDefault: true`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `BusinessOnboardingRequest`: `businessName` (required, max 150), `businessType` (required, max 80), `location` (required, max 150), `baseCurrency` (`baseSelectable = true`: `INR\|USD\|EUR\|GBP\|SGD\|AED`), `openingBalanceAmount` (signed `BigDecimal`, decimal places `<= baseCurrency.minorUnitDigits`), `openingBalanceDate` (`YYYY-MM-DD`, `<= todayUtc`).<br>`{"businessName":"Mehta Wholesale Traders","businessType":"Wholesale & Distribution","location":"Jaipur, India","baseCurrency":"INR","openingBalanceAmount":285000.00,"openingBalanceDate":"2026-12-01"}` |
| **10. Expected Response Structure** | `OnboardingResponse`: `{"businessId":10,"businessName":"Mehta Wholesale Traders","businessType":"Wholesale & Distribution","location":"Jaipur, India","baseCurrency":"INR","displayCurrency":"INR","openingBalance":{"amount":285000.00,"currency":"INR","asOfDate":"2026-12-01"},"onboardedAt":"2026-12-15T14:55:00Z"}` |
| **11. Possible HTTP Status Codes** | `201 Created`, `400 Bad Request` (`VALIDATION_ERROR`, `UNSUPPORTED_BASE_CURRENCY`, `INVALID_MONETARY_PRECISION`, `INVALID_OPENING_BALANCE_DATE`), `401 Unauthorized`, `409 Conflict` (`ALREADY_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.onboarding.OnboardingController#completeOnboarding` |
| **13. Backend Service Location** | `com.exflow.onboarding.OnboardingService#completeOnboarding` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/onboardingService.ts#completeOnboarding` *(planned)* |
| **15. Frontend Component / Page Consumer** | Onboarding workflow *(planned)* |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### BIZ-001 — Get Business Workspace & Configuration

| Field | Specification |
|---|---|
| **1. API ID** | `BIZ-001` |
| **2. API Name** | Get Business Workspace & Configuration |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/business/configuration` |
| **5. Purpose & Description** | Returns workspace metadata, immutable authoritative `baseCurrency`, presentation-only `displayCurrency`, and baseline `openingBalance` details for the authenticated owner's business. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `BusinessConfigurationResponse`: `{"businessId":10,"businessName":"Mehta Wholesale Traders","businessType":"Wholesale & Distribution","location":"Jaipur, India","baseCurrency":"INR","displayCurrency":"INR","openingBalance":{"amount":285000.00,"currency":"INR","asOfDate":"2026-12-01"},"onboardedAt":"2026-12-15T14:55:00Z"}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.business.BusinessController#getConfiguration` |
| **13. Backend Service Location** | `com.exflow.business.BusinessService#getConfiguration` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/businessService.ts#getConfiguration` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/settings/SettingsPage.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### BIZ-002 — Update Display Currency Preference

| Field | Specification |
|---|---|
| **1. API ID** | `BIZ-002` |
| **2. API Name** | Update Display Currency Preference |
| **3. HTTP Method** | `PATCH` |
| **4. Endpoint URL** | `/api/v1/business/display-currency` |
| **5. Purpose & Description** | Updates the owner's presentation-only `displayCurrency` preference (must have `baseSelectable = true`). Never modifies `baseCurrency` or stored financial records. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `UpdateDisplayCurrencyRequest`: `{"displayCurrency":"USD"}` (`baseSelectable = true`: `INR\|USD\|EUR\|GBP\|SGD\|AED`). |
| **10. Expected Response Structure** | `DisplayCurrencyPreferenceResponse`: `{"baseCurrency":"INR","displayCurrency":"USD","displayResolution":{"status":"UNAVAILABLE","requestedCurrency":"USD","effectiveCurrency":"INR","conversionApplied":false,"rate":null,"source":null,"timestamp":null,"unavailabilityReason":"Display conversion from INR to USD is unavailable until an approved conversion provider is configured."}}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`VALIDATION_ERROR`, `UNSUPPORTED_DISPLAY_CURRENCY`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.business.BusinessController#updateDisplayCurrency` |
| **13. Backend Service Location** | `com.exflow.business.BusinessService#updateDisplayCurrency` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/businessService.ts#updateDisplayCurrency` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/settings/SettingsPage.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### BIZ-003 — Update Business Profile

| Field | Specification |
|---|---|
| **1. API ID** | `BIZ-003` |
| **2. API Name** | Update Business Profile |
| **3. HTTP Method** | `PATCH` |
| **4. Endpoint URL** | `/api/v1/business/profile` |
| **5. Purpose & Description** | Updates editable business profile metadata (`businessName`, `businessType`, `location`) for the authenticated owner's single V1 workspace. Preserves immutable `baseCurrency` and `openingBalance`. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `UpdateBusinessProfileRequest`: `{"businessName":"Mehta Wholesale","businessType":"Wholesale","location":"Jaipur, India"}` (`businessName` max 150, `businessType` max 80, `location` max 150). |
| **10. Expected Response Structure** | `BusinessConfigurationResponse`: full configuration including unchanged `baseCurrency`, `displayCurrency`, `openingBalance`, and `onboardedAt`. |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`VALIDATION_ERROR`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.business.BusinessController#updateProfile` |
| **13. Backend Service Location** | `com.exflow.business.BusinessService#updateProfile` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/businessService.ts#updateProfile` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/settings/SettingsPage.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### DASH-001 — Get Dashboard Welcome Financial Summary

| Field | Specification |
|---|---|
| **1. API ID** | `DASH-001` |
| **2. API Name** | Get Dashboard Welcome Financial Summary |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/dashboard/summary` |
| **5. Purpose & Description** | Computes authoritative Current Balance (`openingBalance + qualifyingIncome - qualifyingExpenses` where `transactionDate > openingBalance.asOfDate` and `<= todayUtc`), actual current-month expenses (`max(monthStartUtc, asOfDate + 1d) .. todayUtc`), and Option 3 display resolution. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Query: `displayCurrency` (optional, must have `baseSelectable = true`; defaults to stored `business_configurations.display_currency`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `DashboardSummaryResponse`: `{"ownerName":"Aarav Mehta","businessName":"Mehta Wholesale Traders","businessType":"Wholesale & Distribution","baseCurrency":"INR","openingBalanceBase":285000.00,"openingBalanceAsOfDate":"2026-12-01","calculatedBalanceBase":492350.00,"currentMonthExpensesBase":236950.00,"currentMonthLabel":"December 2026","displayResolution":{"status":"MATCHED","requestedCurrency":"INR","effectiveCurrency":"INR","conversionApplied":false,"rate":null,"source":null,"timestamp":null,"unavailabilityReason":null},"displayAmounts":null}` *(when `status = CONVERTED` in future versions, `displayAmounts` carries `{calculatedBalance, currentMonthExpenses}`)* |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`UNSUPPORTED_DISPLAY_CURRENCY`, `VALIDATION_ERROR`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.dashboard.DashboardController#getSummary` |
| **13. Backend Service Location** | `com.exflow.dashboard.DashboardService#getWelcomeSummary` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/dashboardService.ts#dashboardApi.getSummary`, `frontend/src/services/dashboardAdapter.ts` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/dashboard/DashboardPage.tsx`, `WelcomeSection.tsx`, `WelcomeFinancialSummary.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### CAT-001 — List Business Categories

| Field | Specification |
|---|---|
| **1. API ID** | `CAT-001` |
| **2. API Name** | List Business Categories |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/categories` |
| **5. Purpose & Description** | Returns categories belonging strictly to the authenticated business workspace, optionally filtered by `type` (`INCOME` or `EXPENSE`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Query: `type` (optional `INCOME \| EXPENSE`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | Array of `CategoryResponse`: `[{"id":1,"name":"Sales Revenue","type":"INCOME","isSystemDefault":true,"createdAt":"2026-12-01T09:00:00Z"}]` |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`INVALID_TRANSACTION_TYPE`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.category.CategoryController#listCategories` |
| **13. Backend Service Location** | `com.exflow.category.CategoryService#listCategories` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#listCategories` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `TransactionControlsToolbar.tsx`, `TransactionFormDrawer.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### CAT-002 — Create Transaction Category

| Field | Specification |
|---|---|
| **1. API ID** | `CAT-002` |
| **2. API Name** | Create Transaction Category |
| **3. HTTP Method** | `POST` |
| **4. Endpoint URL** | `/api/v1/categories` |
| **5. Purpose & Description** | Creates a new workspace-scoped `INCOME` or `EXPENSE` category, preventing case-insensitive duplicate names within `(businessId, type)`. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `CreateCategoryRequest`: `{"name":"Packaging Rebates","type":"INCOME"}` (`name` required, trimmed max 60; `type` required `INCOME\|EXPENSE`). |
| **10. Expected Response Structure** | `CategoryResponse`: `{"id":14,"name":"Packaging Rebates","type":"INCOME","isSystemDefault":false,"createdAt":"2026-12-15T14:55:00Z"}` |
| **11. Possible HTTP Status Codes** | `201 Created`, `400 Bad Request` (`VALIDATION_ERROR`), `401 Unauthorized`, `409 Conflict` (`DUPLICATE_CATEGORY`), `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.category.CategoryController#createCategory` |
| **13. Backend Service Location** | `com.exflow.category.CategoryService#createCategory` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#createCategory` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `TransactionFormDrawer.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### TXN-001 — Search, Filter, Sort & Paginate Transactions

| Field | Specification |
|---|---|
| **1. API ID** | `TXN-001` |
| **2. API Name** | Search, Filter, Sort & Paginate Transactions |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/transactions` |
| **5. Purpose & Description** | Returns 1-based paginated transactions for the authenticated business with deterministic `id` tie-breakers plus a date-range-only financial summary excluding Opening Balance and historical `<= as_of_date` rows. `search`, `type`, and `categoryId` affect the paged ledger items only, never `summary` totals. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Query: `search` (optional free-text API filter, not synced to browser URL), `type` (`ALL\|INCOME\|EXPENSE`, default `ALL`), `categoryId` (optional numeric ID), `range` (`all_time\|last_7_days\|last_30_days\|last_90_days\|this_month\|custom`, default `this_month`), `startDate` & `endDate` (required when `range=custom`, must satisfy `startDate <= endDate`), `sort` (`date\|amount\|description\|type`, default `date`), `dir` (`asc\|desc`, default `desc`; secondary tie-breaker `id` matches `dir`), `page` (1-based `>= 1`, default `1`), `size` (`10\|20\|50`, default `20`), `displayCurrency` (optional `baseSelectable = true`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `TransactionPageResponse`: `{"items":[...TransactionSummaryItemResponse],"totalFilteredCount":22,"totalWorkspaceCount":35,"page":1,"size":20,"totalPages":2,"summary":{"totalIncomeBase":213950.00,"totalExpensesBase":176420.50,"netCashFlowBase":37529.50,"qualifyingTransactionCount":18,"openingBalanceAsOfDate":"2026-12-01","appliedStartDate":"2026-12-01","appliedEndDate":"2026-12-15","baseCurrency":"INR","displayResolution":{...},"displaySummary":null}}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`INVALID_DATE_RANGE`, `INVALID_PAGINATION`, `UNSUPPORTED_DISPLAY_CURRENCY`, `VALIDATION_ERROR`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.transaction.TransactionController#listTransactions` |
| **13. Backend Service Location** | `com.exflow.transaction.TransactionService#listTransactions` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#listTransactions` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/transactions/TransactionsPage.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### TXN-002 — Get Transaction Details

| Field | Specification |
|---|---|
| **1. API ID** | `TXN-002` |
| **2. API Name** | Get Transaction Details |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/transactions/{transactionId}` |
| **5. Purpose & Description** | Retrieves full details for one owned transaction, including 3-layer currency metadata (`originalAmount`, `amountBase`, Option 3 `displayResolution`), `exchangeRateToBase` (`1 Original = X Base`), rate source/timestamp, `countsTowardBalance` flag, and payment-linked parent obligation details when applicable. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Path: `transactionId` (`Long`). Query: `displayCurrency` (optional `baseSelectable = true`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `TransactionDetailResponse`: `{"id":101,"description":"Software subscription","type":"EXPENSE","categoryId":7,"categoryName":"Software","date":"2026-12-13","originalAmount":149.00,"originalCurrency":"USD","exchangeRateToBase":84.65000000,"exchangeRateSource":"MANUAL","exchangeRateCapturedAt":"2026-12-13T12:05:00Z","amountBase":12612.85,"baseCurrency":"INR","historicalBeforeOpeningBalance":false,"countsTowardBalance":true,"originType":"DIRECT","isPaymentLinked":false,"linkedObligation":null,"displayResolution":{...},"displayAmount":null,"createdAt":"2026-12-13T12:05:00Z","updatedAt":"2026-12-13T12:05:00Z"}` |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`UNSUPPORTED_DISPLAY_CURRENCY`, `VALIDATION_ERROR`), `401 Unauthorized`, `404 Not Found` (`TRANSACTION_NOT_FOUND`), `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.transaction.TransactionController#getTransaction` |
| **13. Backend Service Location** | `com.exflow.transaction.TransactionService#getTransaction` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#getTransactionById` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `TransactionDetailDrawer.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### TXN-003 — Create Transaction

| Field | Specification |
|---|---|
| **1. API ID** | `TXN-003` |
| **2. API Name** | Create Transaction |
| **3. HTTP Method** | `POST` |
| **4. Endpoint URL** | `/api/v1/transactions` |
| **5. Purpose & Description** | Creates a `DIRECT` transaction owned by the authenticated business. Rejects future dates (`date > todayUtc`), rejects non-`DIRECT` origin/payment link attempts, verifies category ownership & type match, validates `originalCurrency` against `transactionSelectable` ISO 4217 catalog and minor-unit scale, applies `BASE_CURRENCY` (`1.00000000`) or `MANUAL` FX rules, and computes immutable `amountBase` via `BigDecimal` (`RoundingMode.HALF_UP`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | None |
| **9. Request Body Structure** | `CreateTransactionRequest` (excludes `amountBase`, `baseCurrency`): `{"type":"EXPENSE","description":"Cloud ledger license","categoryId":7,"date":"2026-12-13","originalAmount":149.00,"originalCurrency":"USD","exchangeRateToBase":84.65}` *(optional `exchangeRateToBase` omitted/1 when `originalCurrency == baseCurrency`; positive max 8 decimals when foreign, `1 Original = X Base`)*. |
| **10. Expected Response Structure** | `TransactionDetailResponse` (`201 Created`). |
| **11. Possible HTTP Status Codes** | `201 Created`, `400 Bad Request` (`VALIDATION_ERROR`, `FUTURE_TRANSACTION_DATE_NOT_ALLOWED`, `UNSUPPORTED_TRANSACTION_CURRENCY`, `INVALID_MONETARY_PRECISION`, `INVALID_EXCHANGE_RATE`, `CONVERTED_AMOUNT_ROUNDS_TO_ZERO`, `CATEGORY_TYPE_MISMATCH`, `INVALID_ORIGIN_TYPE`), `401 Unauthorized`, `404 Not Found` (`CATEGORY_NOT_FOUND`), `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.transaction.TransactionController#createTransaction` |
| **13. Backend Service Location** | `com.exflow.transaction.TransactionService#createTransaction` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#createTransaction` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `TransactionFormDrawer.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### TXN-004 — Update Ordinary Transaction

| Field | Specification |
|---|---|
| **1. API ID** | `TXN-004` |
| **2. API Name** | Update Ordinary Transaction |
| **3. HTTP Method** | `PUT` |
| **4. Endpoint URL** | `/api/v1/transactions/{transactionId}` |
| **5. Purpose & Description** | Updates an existing `DIRECT` transaction owned by the authenticated business using identical currency, date, category-type, and server-side `BigDecimal` calculation rules. Blocks modification of payment-linked records (`originType != DIRECT`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **8. Request Parameters** | Path: `transactionId` (`Long`). |
| **9. Request Body Structure** | `UpdateTransactionRequest`: `{type, description, categoryId, date, originalAmount, originalCurrency, exchangeRateToBase?}`. |
| **10. Expected Response Structure** | `TransactionDetailResponse` (`200 OK`). |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`VALIDATION_ERROR`, `FUTURE_TRANSACTION_DATE_NOT_ALLOWED`, `UNSUPPORTED_TRANSACTION_CURRENCY`, `INVALID_MONETARY_PRECISION`, `INVALID_EXCHANGE_RATE`, `CONVERTED_AMOUNT_ROUNDS_TO_ZERO`, `CATEGORY_TYPE_MISMATCH`, `INVALID_ORIGIN_TYPE`), `401 Unauthorized`, `404 Not Found` (`TRANSACTION_NOT_FOUND`, `CATEGORY_NOT_FOUND`), `409 Conflict` (`PAYMENT_LINKED_READONLY`), `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.transaction.TransactionController#updateTransaction` |
| **13. Backend Service Location** | `com.exflow.transaction.TransactionService#updateTransaction` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#updateTransaction` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `TransactionFormDrawer.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### TXN-005 — Delete Ordinary Transaction

| Field | Specification |
|---|---|
| **1. API ID** | `TXN-005` |
| **2. API Name** | Delete Ordinary Transaction |
| **3. HTTP Method** | `DELETE` |
| **4. Endpoint URL** | `/api/v1/transactions/{transactionId}` |
| **5. Purpose & Description** | Deletes an ordinary (`DIRECT`) transaction owned by the authenticated business. Rejects payment-linked transactions so receivable/payable outstanding balances stay consistent. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Path: `transactionId` (`Long`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | Empty body (`204 No Content`). |
| **11. Possible HTTP Status Codes** | `204 No Content`, `401 Unauthorized`, `404 Not Found` (`TRANSACTION_NOT_FOUND`), `409 Conflict` (`PAYMENT_LINKED_READONLY`), `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.transaction.TransactionController#deleteTransaction` |
| **13. Backend Service Location** | `com.exflow.transaction.TransactionService#deleteTransaction` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/transactionService.ts#deleteTransaction` *(preview implementation present; REST pending)* |
| **15. Frontend Component / Page Consumer** | `DeleteTransactionModal.tsx` |
| **16. Current Implementation Status** | `Backend Implemented` |

---

### ANA-001 — Get Expense Analytics Overview & Spending Patterns

| Field | Specification |
|---|---|
| **1. API ID** | `ANA-001` |
| **2. API Name** | Get Expense Analytics Overview & Spending Patterns |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/analytics/overview` |
| **5. Purpose & Description** | Computes SQL-aggregated qualifying Income, Expenses, Net Cash Movement, Average Monthly Expenses (divided by calendar months in the qualifying post-opening window including partial/zero-activity months), excluded pre-opening historical count, Option 3 display currency state, and period-over-period spending comparison (`NO_PREVIOUS_BASELINE` when prior expenses equal zero; `UNBOUNDED_RANGE` for `all_time`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Query: `range` (`this_month\|last_7_days\|last_30_days\|last_90_days\|all_time\|custom`, defaults to `this_month` or `custom` when explicit bounds passed), `startDate` & `endDate` (required `YYYY-MM-DD` when `range=custom`, `startDate <= endDate`), `displayCurrency` (optional `baseSelectable = true`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `AnalyticsOverviewResponse`: includes `appliedRange`, `appliedStartDate`, `appliedEndDate`, `effectiveQualifyingStartDate`, `effectiveQualifyingEndDate`, `openingBalanceAsOfDate`, `todayUtc`, `baseCurrency`, `displayResolution`, `qualifyingTransactionCount`, `excludedHistoricalCount`, `totalIncomeBase`, `totalExpensesBase`, `netCashMovementBase`, `averageMonthlyExpensesBase`, `applicableReportingMonths`, `averageMonthlyExpensesNote`, `displayAmounts`, and `spendingComparison`. |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`INVALID_DATE_RANGE`, `UNSUPPORTED_DISPLAY_CURRENCY`, `VALIDATION_ERROR`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.analytics.AnalyticsController#getOverview` |
| **13. Backend Service Location** | `com.exflow.analytics.AnalyticsService#getOverview` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/analyticsService.ts#analyticsApi.getOverview` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/analytics/ExpenseAnalyticsPage.tsx`, `AnalyticsOverview.tsx`, `SpendingComparison.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### ANA-002 — Get Income vs. Expense & Multi-Year Monthly Trends

| Field | Specification |
|---|---|
| **1. API ID** | `ANA-002` |
| **2. API Name** | Get Income vs. Expense & Multi-Year Monthly Trends |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/analytics/trends` |
| **5. Purpose & Description** | Aggregates qualifying `INCOME` and `EXPENSE` base-currency totals in MySQL into continuous chronological comparison buckets (`DAY` or `MONTH` matching `groupBy`) and complete untruncated multi-year `monthlyTrends` series (including zero-activity buckets represented as `0.00`). |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Query: `range`, `startDate`, `endDate`, `groupBy` (`auto\|day\|month`, default `auto`; explicit `day` supports up to 366 days), `displayCurrency` (optional `baseSelectable = true`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `AnalyticsTrendsResponse`: period/currency metadata, `requestedGroupBy`, `comparisonGranularity` (`DAY\|MONTH`), `comparisonSeries`, and `monthlyTrends`. |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`INVALID_DATE_RANGE`, `INVALID_GROUP_BY`, `UNSUPPORTED_DISPLAY_CURRENCY`, `VALIDATION_ERROR`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.analytics.AnalyticsController#getTrends` |
| **13. Backend Service Location** | `com.exflow.analytics.AnalyticsService#getTrends` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/analyticsService.ts#analyticsApi.getTrends` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/analytics/ExpenseAnalyticsPage.tsx`, `IncomeExpenseChart.tsx`, `MonthlyTrendChart.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### ANA-003 — Get Expense Category Breakdown & Highest Spending Categories

| Field | Specification |
|---|---|
| **1. API ID** | `ANA-003` |
| **2. API Name** | Get Expense Category Breakdown & Highest Spending Categories |
| **3. HTTP Method** | `GET` |
| **4. Endpoint URL** | `/api/v1/analytics/categories` |
| **5. Purpose & Description** | Aggregates qualifying `EXPENSE` transactions grouped by owned business category (`EXPENSE` categories only), sorted deterministically (`totalAmountBase DESC`, `transactionCount DESC`, `LOWER(categoryName) ASC`, `categoryId ASC`), computing exact percentage share (`null` when total qualifying expenses equal zero) and returning both full `breakdown` and top-5 `highestSpendingCategories`. |
| **6. Authentication Requirement** | `JWT Bearer Required` |
| **7. Required Request Headers** | `Authorization: Bearer <token>` |
| **8. Request Parameters** | Query: `range`, `startDate`, `endDate`, `displayCurrency` (optional `baseSelectable = true`). |
| **9. Request Body Structure** | `None` |
| **10. Expected Response Structure** | `AnalyticsCategoryBreakdownResponse`: period/currency metadata, `totalQualifyingExpensesBase`, `displayTotalQualifyingExpenses`, `totalExpenseTransactionCount`, `categoriesWithSpendingCount`, `breakdown`, and `highestSpendingCategories`. |
| **11. Possible HTTP Status Codes** | `200 OK`, `400 Bad Request` (`INVALID_DATE_RANGE`, `UNSUPPORTED_DISPLAY_CURRENCY`, `VALIDATION_ERROR`), `401 Unauthorized`, `412 Precondition Failed` (`BUSINESS_NOT_ONBOARDED`), `500 Internal Server Error` |
| **12. Backend Controller Location** | `com.exflow.analytics.AnalyticsController#getCategoryBreakdown` |
| **13. Backend Service Location** | `com.exflow.analytics.AnalyticsService#getCategoryBreakdown` |
| **14. Frontend Service / API Client Location** | `frontend/src/services/analyticsService.ts#analyticsApi.getCategoryBreakdown` |
| **15. Frontend Component / Page Consumer** | `frontend/src/pages/analytics/ExpenseAnalyticsPage.tsx`, `CategoryBreakdown.tsx`, `TopExpenseCategories.tsx` |
| **16. Current Implementation Status** | `Integrated` |

---

### REC-001..REC-009 — Customer Receivables Lifecycle (`/api/v1/receivables`)

| API ID | Method & Path | Purpose | Controller / Service | Frontend Consumer | Status |
|---|---|---|---|---|---|
| `REC-001` | `GET /api/v1/receivables/summary` | Returns business-base totals plus per-currency breakdown (`currencyBreakdowns`), open count, overdue count, and Option 3 display resolution without fabricating FX on unpaid obligations. | `ReceivableController#getSummary` / `ObligationService#getSummary` | `obligationApi.getSummary`, `ReceivablesPayablesPage.tsx` | `Integrated` |
| `REC-002` | `GET /api/v1/receivables` | Paginated search (`customerName`, `description`, `referenceNumber`), status (`ALL\|OPEN\|PARTIALLY_PAID\|PAID\|CANCELLED`), `overdueOnly`, issue date range, sorting (`dueDate\|outstandingAmount\|issueDate\|originalAmount`), and summary strip. | `ReceivableController#listReceivables` / `ObligationService#listObligations` | `obligationApi.listObligations`, `ReceivablesPayablesPage.tsx` | `Integrated` |
| `REC-003` | `GET /api/v1/receivables/{receivableId}` | Returns receivable details, derived `overdue` flag, action guards (`canEdit`, `canRecordPayment`, `canCancel`), and complete immutable settlement/reversal payment history with linked ledger transaction IDs. | `ReceivableController#getReceivable` / `ObligationService#getDetail` | `obligationApi.getDetail`, `ObligationDetailDrawer.tsx` | `Integrated` |
| `REC-004` | `POST /api/v1/receivables` | Creates an `OPEN` customer receivable (`originalAmount > 0`, supported ISO 4217 `currency`, `dueDate >= issueDate`). Generates zero cash transactions or balance change. | `ReceivableController#createReceivable` / `ObligationService#createObligation` | `obligationApi.createObligation`, `ObligationFormDrawer.tsx` | `Integrated` |
| `REC-005` | `PATCH /api/v1/receivables/{receivableId}` | Updates editable metadata (`counterpartyName`, `description`, `referenceNumber`, `dueDate >= issueDate`, `notes`) while `OPEN` or `PARTIALLY_PAID`. Rejects `PAID` or `CANCELLED` (`409 OBLIGATION_LOCKED`). | `ReceivableController#updateReceivable` / `ObligationService#updateObligation` | `obligationApi.updateObligation`, `ObligationFormDrawer.tsx` | `Integrated` |
| `REC-006` | `GET /api/v1/receivables/{receivableId}/payments` | Returns chronological settlement and reversal payment records with `historicalBeforeOpeningBalance`, `countsTowardBalance`, FX metadata, and linked transaction IDs. | `ReceivableController#listPayments` / `ObligationService#listPayments` | `obligationApi.listPayments`, `ObligationDetailDrawer.tsx` | `Integrated` |
| `REC-007` | `POST /api/v1/receivables/{receivableId}/payments` | Atomically records a partial or full customer receipt under parent `FOR UPDATE` lock (`0 < paymentAmount <= outstandingAmount`, `issueDate <= paymentDate <= todayUtc`, `currency == obligation.currency`), creating a read-only `RECEIVABLE_PAYMENT` (`INCOME`) transaction and updating status (`PARTIALLY_PAID` / `PAID`). | `ReceivableController#recordPayment` / `ObligationService#recordPayment` | `obligationApi.recordPayment`, `RecordPaymentDrawer.tsx` | `Integrated` |
| `REC-008` | `POST /api/v1/receivables/{receivableId}/payments/{paymentId}/reverse` | Atomically reverses an active `SETTLEMENT` payment with mandatory non-blank `reversalReason`, `target.paymentDate <= reversalDate <= todayUtc`, deterministic `EXPENSE` fallback category (`Operating Expenses`), immutable `REVERSAL` row copying exact FX/amount, read-only `RECEIVABLE_REVERSAL` (`EXPENSE`) ledger entry, and recalculated balance. | `ReceivableController#reversePayment` / `ObligationService#reversePayment` | `obligationApi.reversePayment`, `ReversePaymentModal.tsx` | `Integrated` |
| `REC-009` | `POST /api/v1/receivables/{receivableId}/cancel` | Permanently transitions an `OPEN` receivable with zero payment history to `CANCELLED` (`409 OBLIGATION_HAS_PAYMENTS` otherwise). Preserved in historical views; non-deletable and non-payable. | `ReceivableController#cancelReceivable` / `ObligationService#cancelObligation` | `obligationApi.cancelObligation`, `ObligationDetailDrawer.tsx` | `Integrated` |

---

### PAY-001..PAY-009 — Supplier Payables Lifecycle (`/api/v1/payables`)

| API ID | Method & Path | Purpose | Controller / Service | Frontend Consumer | Status |
|---|---|---|---|---|---|
| `PAY-001` | `GET /api/v1/payables/summary` | Returns supplier payable totals (base-currency aggregates + `currencyBreakdowns`), open count, overdue count, and Option 3 resolution. | `PayableController#getSummary` / `ObligationService#getSummary` | `obligationApi.getSummary`, `ReceivablesPayablesPage.tsx` | `Integrated` |
| `PAY-002` | `GET /api/v1/payables` | Paginated search, status filtering, `overdueOnly`, issue date range filtering, sorting, and summary totals. | `PayableController#listPayables` / `ObligationService#listObligations` | `obligationApi.listObligations`, `ReceivablesPayablesPage.tsx` | `Integrated` |
| `PAY-003` | `GET /api/v1/payables/{payableId}` | Returns payable details, derived `overdue` state, action flags, and immutable settlement/reversal payment history. | `PayableController#getPayable` / `ObligationService#getDetail` | `obligationApi.getDetail`, `ObligationDetailDrawer.tsx` | `Integrated` |
| `PAY-004` | `POST /api/v1/payables` | Creates an `OPEN` supplier payable. Generates zero expense transactions or balance decrease. | `PayableController#createPayable` / `ObligationService#createObligation` | `obligationApi.createObligation`, `ObligationFormDrawer.tsx` | `Integrated` |
| `PAY-005` | `PATCH /api/v1/payables/{payableId}` | Updates editable metadata while `OPEN` or `PARTIALLY_PAID` (`dueDate >= issueDate`). | `PayableController#updatePayable` / `ObligationService#updateObligation` | `obligationApi.updateObligation`, `ObligationFormDrawer.tsx` | `Integrated` |
| `PAY-006` | `GET /api/v1/payables/{payableId}/payments` | Returns chronological settlement and reversal payment records for the payable. | `PayableController#listPayments` / `ObligationService#listPayments` | `obligationApi.listPayments`, `ObligationDetailDrawer.tsx` | `Integrated` |
| `PAY-007` | `POST /api/v1/payables/{payableId}/payments` | Atomically records a partial or full supplier payment under `FOR UPDATE` lock, creating a read-only `PAYABLE_PAYMENT` (`EXPENSE`) transaction and reconciling settled/outstanding balances. | `PayableController#recordPayment` / `ObligationService#recordPayment` | `obligationApi.recordPayment`, `RecordPaymentDrawer.tsx` | `Integrated` |
| `PAY-008` | `POST /api/v1/payables/{payableId}/payments/{paymentId}/reverse` | Atomically reverses an active `SETTLEMENT` payment with mandatory `reversalReason`, deterministic `INCOME` fallback category (`Other Income`), immutable `REVERSAL` row, and read-only `PAYABLE_REVERSAL` (`INCOME`) transaction (reconciled against original expense category in Analytics). | `PayableController#reversePayment` / `ObligationService#reversePayment` | `obligationApi.reversePayment`, `ReversePaymentModal.tsx` | `Integrated` |
| `PAY-009` | `POST /api/v1/payables/{payableId}/cancel` | Transitions an `OPEN` payable with zero payment history to `CANCELLED`. | `PayableController#cancelPayable` / `ObligationService#cancelObligation` | `obligationApi.cancelObligation`, `ObligationDetailDrawer.tsx` | `Integrated` |
