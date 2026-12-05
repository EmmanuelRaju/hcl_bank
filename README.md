# My Bank frontend

Component-based React + TypeScript frontend based on `Frontend_High_Level_Design.md` and the WhatsApp screen references.

## Run and verify

```powershell
npm install
npm run dev
npm run lint
npm test
npm run test:coverage
npm run build
```

Prettier is configured to format CSS, JavaScript, JSX, TypeScript, and TSX files on save in VS Code. Use `npm run format` to format the source files manually.

The development server enables the clearly marked sample-data experience. Use the prefilled demo credentials; the demo OTP is `123456`. Balances and transfers display in INR and only modify in-memory sample data.

## Architecture

- `src/app`: application composition and demo state.
- `src/features`: authentication, account, dashboard, transfer, and beneficiary pages.
- `src/components/ui`: shared accessible controls, dialogs, tables, feedback, and error boundary.
- `src/components/layout`: navigation, brand, and account identity components.
- `src/domain`: sample data, currency/date formatting, and client-side transfer validation.
- `src/services/types.ts`: session and banking API contracts for replacing the mock adapter.
- `src/services/mockSessionService.ts`: demo sign-in and 15-minute in-memory sessions.
- `src/services/mockBankingService.ts`: session-guarded account, beneficiary, OTP, and transfer operations.
- `src/services/publicDemoFeedService.ts`: fetches a public placeholder feed and caches only that public response in tab session storage.
- `src/features/dashboard/PublicDemoFeed.tsx`: displays the external sample feed with loading, error, and retry states.
- `src/styles/tokens.css`: blue color, typography, focus, and surface tokens.

Vitest enforces 100% statements, branches, functions, and lines for shared UI primitives, domain modules, and mock services. App-level login, beneficiary, and transfer workflows have integration tests; this is not a claim of 100% coverage across all feature-page rendering.

## Security boundary

This repository contains a frontend prototype, **not a production-ready banking system**. `MockSessionService` keeps an expiring demo session in JavaScript memory only; it does not issue or verify a JWT, and refresh/sign-out clears the session. `MockBankingService` simulates banking operations in memory, including a fixed, visible OTP that is never delivered. The demo credentials and OTP are public test values, not secrets.

The dashboard makes a GET request to `https://jsonplaceholder.typicode.com/posts?_limit=3` for unrelated public placeholder posts. No account data or credentials are sent to that service. The response is visible in the browser Network panel and is cached under `sessionStorage` → `mybank:demo:public-feed` for inspection in the Application panel. This feed is only for demonstrating external API integration; it is not banking or financial advice.

The production build fails closed with a configuration notice; do not remove that gate until the approved backend is connected.

Before any real customer use, implement and independently review:

- server-side authentication, authorization, session expiry, and CSRF protection;
- server-issued and server-validated OTP with rate limits, expiry, and audit trails;
- atomic transfer execution, balance checks, idempotency, fraud controls, and reconciliation;
- an API adapter using an approved origin and server-managed `HttpOnly`, `Secure`, `SameSite` cookies (never store credentials or tokens in browser storage);
- production CSP and transport/security headers at the hosting layer, privacy notices, consent records, logging/monitoring, and data-retention controls.

The Vite dev and preview servers add basic security headers for local verification. Their configuration is not a substitute for production hosting, API, or banking security controls. Do not connect real banking data to a public mock API or put a JWT signing secret in this frontend.
