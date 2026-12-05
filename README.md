# My Bank frontend

Component-based React + TypeScript frontend based on `Frontend_High_Level_Design.md` and the WhatsApp screen references.

## Run and verify

```powershell
npm install
npm install --prefix server
Copy-Item server\.env.example server\.env
# Configure the Twilio Verify values and DEMO_PHONE_NUMBER in server\.env.
npm run dev:server
```

In a second terminal:

```powershell
npm run dev
```

To run checks:

```powershell
npm run test:server
npm run lint
npm test
npm run test:coverage
npm run build
```

Tailwind CSS v4 is integrated with Vite alongside the existing stylesheet, without enabling Tailwind's global reset. Prettier formats CSS, JavaScript, JSX, TypeScript, and TSX on save in VS Code; use `npm run format` to format source files manually.

The development server proxies `/api` requests to the Express API at `http://127.0.0.1:3001`. The API persists data in `server/data/mybank.sqlite` and seeds a demo user in development. Use Customer ID `MB-402918` and password `DemoOnly123`; set `DEMO_PHONE_NUMBER` to an SMS-capable number in E.164 format before using transfers. New registrations receive a generated Customer ID and must choose a password with at least 12 characters.

After one minute without pointer, keyboard, touch, or scroll activity, the browser opens a warning modal with a 60-second countdown. Activity or selecting **Stay signed in** closes the warning and renews the session. If the countdown finishes, the API session is ended and the app navigates to `/session-timeout`, where the user can return to sign-in. The server session lasts two minutes by default so it remains valid throughout the warning; set `SESSION_IDLE_TIMEOUT_SECONDS` to change the shared limit (minimum: `120`). While active, throttled heartbeats slide the expiry of the HTTP-only session cookie and SQLite token record.

Twilio Verify sends transfer codes by SMS. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` in `server/.env`; credentials are never sent to or bundled with the frontend. OTP delivery returns a setup error until these values are configured. Real SMS may incur provider charges.

### API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/heartbeat`, `DELETE /api/auth/logout`
- `GET /api/account`, `GET /api/account/snapshot`, `GET /api/transactions`
- `GET /api/beneficiaries`, `POST /api/beneficiaries`, `PUT /api/beneficiaries/:id`, `DELETE /api/beneficiaries/:id`
- `POST /api/transfers/otp`, `POST /api/transfers`
- `GET /api/health`

The API uses SQLite-backed accounts and idle-expiring sessions, hashed passwords, HTTP-only SameSite cookies, rate limits, and Twilio Verify for OTP checks. This remains a demo implementation, not a production banking system; never use real customer data or real funds.

## Architecture

- `src/app`: application composition and API-backed demo state.
- `src/features`: authentication, account, dashboard, transfer, and beneficiary pages.
- `src/components/ui`: shared accessible controls, dialogs, tables, feedback, and error boundary.
- `src/components/layout`: navigation, brand, and account identity components.
- `src/domain`: sample data, currency/date formatting, and client-side transfer validation.
- `src/services/types.ts`: shared account, session, and transfer types.
- `src/services/mockSessionService.ts` and `src/services/mockBankingService.ts`: in-memory test doubles.
- `src/services/httpApi.ts`: same-origin API client used by the development app.
- `server/src`: separate Express API, SQLite persistence, session auth, and Twilio Verify integration.
- `src/styles/tokens.css`: blue color, typography, focus, and surface tokens.

Vitest tests shared UI primitives, domain modules, and test doubles. Frontend API-flow tests use a test fetch adapter; `npm run test:server` exercises the Express endpoints against in-memory SQLite.

## Security boundary

This repository contains a demo banking prototype, **not a production-ready banking system**. The API uses bcrypt password hashes, opaque SQLite-backed HTTP-only sessions, and Twilio Verify for SMS challenges. The seeded demo credentials are public test values. Email addresses are collected but not verified, and transfer records do not move real funds.

The production frontend build still fails closed with a configuration notice. Do not remove that gate or connect real customer data until an approved production backend and security review are complete.

Before any real customer use, implement and independently review:

- production-grade identity checks, session revocation/rotation, CSRF defenses, and distributed rate limiting;
- verified contact details, audited consent retention, audit trails, fraud controls, idempotency, and reconciliation;
- regulated payment infrastructure and provider-approved OTP delivery;
- production CSP, transport/security headers, privacy notices, and data-retention controls.

The local Vite server proxies API requests for development only. Its configuration and the Express demo API are not substitutes for production hosting, API, or banking security controls. Do not connect real banking data or put provider secrets in frontend code.
