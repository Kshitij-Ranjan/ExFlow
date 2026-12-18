# ExFlow (Expense-Flow)

**ExFlow** is a full-stack financial tracking and analytics web application designed for non-technical small business owners to record income and expenses, track multi-currency transactions safely, and monitor their current calculated cash position cleanly.

---

## Project Overview

Small business owners often rely on scattered spreadsheets or overly complex accounting software to answer simple day-to-day financial questions. ExFlow provides an approachable, authoritative general ledger with strict monetary precision and clear business rules.

### Core Business & Financial Rules
- **Not a banking or payment processor:** ExFlow tracks financial records and does not move funds, hold wallets, or process bank payments.
- **Single-workspace V1 model:** One authenticated business owner manages one business workspace (`INR`, `USD`, `EUR`, `GBP`, `SGD`, or `AED` base currency).
- **Signed Opening Balance & Cutoff Boundary:** Onboarding captures an authoritative opening balance (positive, zero, or negative) effective at the end of `openingBalanceAsOfDate`. Transactions dated **on or before** that effective date are stored as historical records and excluded from current balance calculations:
  `Current Balance = Opening Balance + Qualifying Income − Qualifying Expenses`
- **Transaction-Time Foreign Currency vs. Display Currency (Option 3):** Foreign-currency transactions capture a manual exchange rate (`1 Original Currency = X Base Currency`) and store the historical converted base amount in `DECIMAL(19,4)` (`RoundingMode.HALF_UP`). Global Display Currency conversion uses an unavailable-by-default policy (Option 3) until an approved rate provider is configured: when `displayCurrency` differs from `baseCurrency`, stored base values are shown with an explicit unavailability notice rather than fabricated rates.
- **Decimal Precision:** Backend calculations run in Java `BigDecimal`; the frontend preserves decimal strings using `BigInt`-scaled utilities and custom RFC-8259 token quoting (`parsePrecisionSafeJson`) without binary float rounding.

---

## Technology Stack

### Frontend
- **React 19** (`react`, `react-dom`)
- **TypeScript** (`~5.7`)
- **Vite** (`6.x`)
- **Tailwind CSS** (`4.x`) + centralized CSS design tokens (`src/styles/index.css`)

### Backend
- **Java 21**
- **Spring Boot 3.2.4** (Web, Validation)
- **Spring Security** & **JWT** (`jjwt` `0.11.5`, stateless Bearer tokens stored per browser tab in `sessionStorage`)
- **Spring Data JPA / Hibernate ORM** (`ddl-auto=validate`, UTC `Clock`)
- **Maven**

### Database
- **MySQL 8.0** (`utf8mb4_unicode_ci`, `DECIMAL(19,4)` monetary amounts, `DECIMAL(19,8)` exchange rates, `DATETIME(6)` UTC timestamps)
- **Flyway** (`V1`–`V4` SQL migrations)

---

## Architecture

ExFlow separates the Vite React SPA (`frontend/`) from the modular monolithic Spring Boot REST API (`backend/`) over JSON/HTTP (`/api/v1/*`), backed by MySQL 8.0.

```mermaid
flowchart LR
    UI["React 19 SPA<br/>(Vite :5173)"] -->|"HTTPS / JSON + Bearer JWT<br/>(/api/v1/*)"| SEC["Spring Security &<br/>JwtAuthenticationFilter"]
    SEC --> AUTH["Auth & Owner<br/>(/auth/*, /owner/me)"]
    SEC --> ONB["Onboarding & Business<br/>(/onboarding/business, /business/*)"]
    SEC --> CAT["Categories<br/>(/categories)"]
    SEC --> TXN["Transactions<br/>(/transactions)"]
    SEC --> DASH["Dashboard Summary<br/>(/dashboard/summary)"]
    SEC --> ANA["Expense Analytics<br/>(/analytics/*)"]
    SEC --> OBL["Receivables & Payables<br/>(/receivables/*, /payables/*)"]
    AUTH --> DB["MySQL 8.0<br/>(Flyway V1–V4)"]
    ONB --> DB
    CAT --> DB
    TXN --> DB
    DASH --> DB
    ANA --> DB
    OBL --> DB
```

- **Authentication flow:** `/auth/register` and `/auth/login` omit Bearer tokens and return a signed JWT plus owner onboarding status (`sessionStorage`). Protected workspace routes restore sessions via `GET /api/v1/owner/me` and require `Authorization: Bearer <token>`.
- **Financial flow:** Categories (`INCOME` / `EXPENSE`) and Transactions (`DIRECT` entries in base or any curated ISO 4217 currency with currency-aware 0/2/3 minor-unit precision) persist authoritatively in MySQL; `DASH-001` (`GET /api/v1/dashboard/summary`) aggregates qualifying totals server-side relative to `opening_balances.as_of_date`.

---

## Implemented Features vs. Postponed Scope

### Implemented in V1
- Public editorial landing page (`/`)
- Owner registration (`/register`) and sign-in (`/login`) with BCrypt password verification
- Business onboarding (`/onboarding`) with base currency selection, signed opening balance, and starter category seeding
- Opening balance cutoff enforcement across Dashboard and Transactions
- Income & Expense category management (`GET/POST /api/v1/categories`, seeded + custom type-scoped categories)
- Direct Income & Expense ledger (`/transactions`) with create, view details, edit, delete, and payment-linked read-only protections (`RECEIVABLE_PAYMENT`, `PAYABLE_PAYMENT`)
- Foreign-currency transaction entry (`0`, `2`, and `3` decimal ISO 4217 currencies + manual FX rate up to 8 decimals) and Option 3 Display Currency indicator
- Financial Welcome Dashboard (`/dashboard`) showing live `DASH-001` Current Balance, current-month Total Expenses, and balance hide/show toggle
- Search, type/category/date-range filters (`this_month`, `last_7_days`, `last_30_days`, `last_90_days`, `all_time`, `custom`), sorting, and pagination (`10 | 20 | 50`)
- Expense Analytics (`/analytics`) powered by SQL-aggregated backend endpoints (`GET /api/v1/analytics/overview`, `/trends`, `/categories`): period overview metrics, daily/monthly Income vs. Expense comparisons, multi-year Monthly Financial Trends, category donut / signed recovery visualizations, ranked highest-spending breakdowns, and historical period-over-period spending patterns
- Receivables & Payables (`/receivables-payables`) powered by `/api/v1/receivables/*` and `/api/v1/payables/*`: credit obligation tracking, derived overdue flags, atomic partial/full settlements generating read-only linked ledger transactions, immutable payment reversals with audit reasons, and workspace Settings (`/settings`)
- Light and Dark themes (floating liquid-glass surfaces) and tab-scoped JWT session restoration

### Postponed / Out of Scope for V1
The following capabilities are **not** implemented in V1:
- Forecasting, predictive/AI insights, automated recurring obligations, tax calculations, PDF invoice generation, external live FX rate providers, bank/payment-gateway integrations, and multi-user team roles

---

## Project Structure

```text
ExFlow/
├── backend/
│   ├── src/main/java/com/exflow/   # analytics, auth, business, category, common, config, dashboard, exception, obligation, onboarding, owner, security, transaction, validation
│   ├── src/main/resources/
│   │   ├── application.properties  # Server port, MySQL/Flyway, UTC Jackson, CORS & JWT config
│   │   └── db/migration/           # Flyway V1__*, V2__*, V3__*, V4__* MySQL 8 migrations
│   ├── src/test/java/com/exflow/   # Backend unit, security, validation & MySQL integration tests
│   ├── .env.example                # Backend environment template (no real secrets)
│   ├── Dockerfile
│   └── pom.xml
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/             # Shared icons, auth shell, route error boundary, placeholders
│   │   ├── contexts/               # AuthContext (sessionStorage session restoration)
│   │   ├── hooks/                  # useAuth, useAppRoute, useTheme, useTransactionQueryState
│   │   ├── layouts/                # Floating Sidebar, Topbar, DashboardLayout
│   │   ├── pages/                  # home, auth, onboarding, dashboard, transactions, analytics, receivables-payables, settings
│   │   ├── services/               # httpClient, apiConfig, auth/owner/onboarding/business/category/transaction/dashboard/analytics/obligation/settings APIs & adapters
│   │   ├── styles/                 # Tailwind + Light/Dark design tokens (index.css)
│   │   ├── types/                  # dashboard.ts, transactions.ts
│   │   ├── utils/                  # BigInt decimal.ts, ISO 4217 currency.ts, authFormErrors.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tests/                      # Frontend unit & integration boundary tests
│   ├── .env.example                # Frontend VITE_API_BASE_URL template
│   ├── package.json
│   └── vite.config.ts
├── docs/
│   ├── api-documentation/API_REGISTRY.md
│   ├── database-schema/
│   ├── design-specifications/
│   └── project-requirements/
├── scripts/
│   ├── start-local.sh              # Portable local startup helper (MySQL readiness + Backend + Vite)
│   ├── stop-local.sh               # Stops tracked local Backend/Vite PIDs safely
│   └── check-local.sh              # Verifies Docker, MySQL readiness, Java 21, env vars, and HTTP endpoints
├── .gitignore
├── docker-compose.yml
└── README.md
```

---

## Environment Variables

### Frontend (`frontend/.env.example` → `frontend/.env.local`)
| Variable | Requirement | Default / Local Example | Notes |
|---|---|---|---|
| `VITE_API_BASE_URL` | **Mandatory** | `http://localhost:8080` | Validated strictly by `normalizeAndValidateApiBaseUrl`. Never put secrets in `VITE_*` variables (exposed to browser JS). |

Create local config cleanly without tracking it in Git:
```bash
cp frontend/.env.example frontend/.env.local
```

### Backend (`backend/.env.example` / Shell Environment)
Configured in [`backend/src/main/resources/application.properties`](backend/src/main/resources/application.properties):

| Variable | Requirement | Default (`application.properties`) | Notes |
|---|---|---|---|
| `PORT` | Optional | `8080` | Spring Boot HTTP listen port |
| `DB_URL` | Optional *(override to `:3308` for Docker setup)* | `jdbc:mysql://localhost:3306/exflow?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC` | Use port `3308` with ExFlow Docker MySQL (`serverTimezone=UTC` required) |
| `DB_USERNAME` | **Mandatory** | *(empty)* | MySQL username |
| `DB_PASSWORD` | **Mandatory** | *(empty)* | MySQL password (never commit) |
| `JWT_SECRET` | **Mandatory** | *(empty)* | HS256 secret at least **32 bytes (256 bits)**; app fails fast if missing/weak |
| `CORS_ALLOWED_ORIGINS` | Optional | `http://localhost:5173` | Allowed frontend origin(s) |

---

## Local Development Setup

ExFlow uses MySQL host port **3308** by default in Docker so it does not collide with any existing system MySQL running on port `3306`.

### Quick Start Using Helper Scripts (`scripts/`)
1. Configure local env files (once):
   ```bash
   cp frontend/.env.example frontend/.env.local
   cp backend/.env.example backend/.env
   # Edit backend/.env with your local DB_USERNAME, DB_PASSWORD, and a strong 32+ byte JWT_SECRET
   ```
2. Start everything (reuses `exflow-mysql-local` if present or launches Docker Compose MySQL, waits for MySQL readiness, starts Spring Boot on `8080`, starts Vite on `5173`):
   ```bash
   ./scripts/start-local.sh
   ```
3. Verify status & stop when done:
   ```bash
   ./scripts/check-local.sh
   ./scripts/stop-local.sh            # stops tracked backend & Vite PIDs (keeps MySQL data)
   ./scripts/stop-local.sh --with-mysql  # also stops the MySQL container without removing volumes
   ```

### Workflow A: Docker Compose + Maven + Vite (Manual / Fresh Machine)
1. **Export backend & MySQL credentials** (or load from `backend/.env`):
   ```bash
   export MYSQL_DATABASE=exflow
   export MYSQL_USER=exflow
   export MYSQL_PASSWORD="<your-local-db-password>"
   export MYSQL_ROOT_PASSWORD="<your-local-root-password>"
   export MYSQL_PORT=3308
   export DB_URL="jdbc:mysql://localhost:3308/exflow?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
   export DB_USERNAME="$MYSQL_USER"
   export DB_PASSWORD="$MYSQL_PASSWORD"
   export JWT_SECRET="<your-strong-256-bit-jwt-secret>"
   export CORS_ALLOWED_ORIGINS="http://localhost:5173"
   ```
2. **Start MySQL 8.0 and wait for connection readiness** (do not start Spring Boot until `mysqld` accepts authenticated connections):
   ```bash
   docker compose up -d mysql
   until docker exec exflow-mysql mysqladmin ping -h 127.0.0.1 -u"$DB_USERNAME" -p"$DB_PASSWORD" --silent; do sleep 1; done
   ```
3. **Start Spring Boot backend (Java 21):**
   ```bash
   cd backend && mvn spring-boot:run
   ```
   *(Or if packaged: `java -jar backend/target/exflow-backend-0.0.1-SNAPSHOT.jar`.)*
4. **Configure and start Vite frontend:**
   ```bash
   cd frontend
   cp .env.example .env.local   # contains VITE_API_BASE_URL=http://localhost:8080
   npm install
   npm run dev -- --host localhost --port 5173
   ```

### Workflow B: Existing Local Docker MySQL (`exflow-mysql-local`)
If your machine already has the persistent `exflow-mysql-local` container (port `3308`, volume `exflow_mysql_local_data`) and `frontend/.env.local`:
1. Start the container if stopped and verify readiness:
   ```bash
   docker start exflow-mysql-local
   docker exec exflow-mysql-local mysqladmin ping -h 127.0.0.1 -uexflow -p"<your-local-db-password>" --silent
   ```
2. Start Spring Boot with `DB_URL` pointing to `localhost:3308/exflow` and matching `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`.
3. Start Vite from `frontend/` (`npm run dev -- --host localhost --port 5173`), or run `./scripts/start-local.sh` after placing your credentials in `backend/.env` or exporting them in your shell.

---

## Testing Commands

- **Frontend TypeScript, Production Build & Unit Tests:**
  ```bash
  cd frontend
  npm run typecheck
  npm run build
  node --test tests/stage6aFoundation.test.mjs
  ```
- **Backend Unit + MySQL Integration Tests (Java 21):**
  ```bash
  EXFLOW_MYSQL_IT=true \
  DB_URL="jdbc:mysql://localhost:3308/exflow?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC" \
  DB_USERNAME=exflow \
  DB_PASSWORD="<your-local-db-password>" \
  JWT_SECRET="<your-test-256-bit-jwt-secret>" \
  mvn -f backend/pom.xml test
  ```

---

## Production Configuration Guidance

Do **not** reuse local development URLs or test secrets in production:
- **Frontend (`VITE_API_BASE_URL`):** Set `VITE_API_BASE_URL` in your frontend hosting platform's build settings to the deployed `https://` backend API URL. Never use `http://localhost:8080` in deployed builds or for access from remote devices.
- **`VITE_*` variables are public:** Anything prefixed with `VITE_` is embedded in browser bundles. Never store database credentials, API keys, or `JWT_SECRET` in frontend environment variables.
- **Backend Secrets & Database:** Inject strong production `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and a unique 256-bit+ `JWT_SECRET` exclusively through your hosting provider's secrets manager / environment configuration.
- **CORS (`CORS_ALLOWED_ORIGINS`):** Configure `CORS_ALLOWED_ORIGINS` on the backend to the exact deployed frontend HTTPS origin (not wildcard `*`).
