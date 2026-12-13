# Authentication Architecture — Raport Integrasi 2026

> This document describes the authentication and authorization implementation in the Raport Integrasi 2026 source archive. The GitHub repository currently contains this documentation and a README; application source files are not yet committed here.

## Overview

The application uses separate authentication paths for the owner (Super Admin) and operational staff (teachers, homeroom teachers, and administrators).

- **Super Admin:** username + password, verified server-side.
- **Staff:** account-specific login link and PIN, verified server-side.
- **Authorization:** role and assigned class/scope checks are performed after authentication.
- **Data access:** authenticated sessions are bridged to the legacy data service; browser-provided legacy credentials are not accepted as proof of owner identity.

Authentication is not the same as authorization: a valid session identifies a user, while role/assignment checks determine which records and features that user may access.

## Components

| Component | Responsibility |
|---|---|
| `LoginView.tsx` | Main login UI |
| `SuperAdminLogin.tsx` | Owner login UI |
| `AccountAccessModal.tsx` | Account access management UI |
| `server/ownerAuth.ts` | Owner password verification, session creation and validation |
| `server/ownerVault.ts` | Reads/writes encrypted owner-account vault data |
| `server/ownerBridge.ts` | Validates owner session and bridges authenticated requests to legacy data services |
| `server/pinAuth.ts` | Staff PIN/login-link authentication and staff sessions |
| `server/pinSecurity.ts` | PIN security helpers |
| `server/access.ts` | Role and access-scope checks |
| `server/administratorScopes.ts` | Administrator scope definitions |
| `server/loginLinks.ts` | Staff login-link handling |
| `api/owner.ts` | Owner authentication API entry point |
| `api/raport.ts` | Raport API entry point and service integration |
| `server/proxyClient.ts` | Signed legacy service requests |
| `supabase/functions/raport-owner-vault/index.ts` | Edge Function verification and vault access |
| `supabase/owner-vault.sql` | Owner vault table and database access policy |

## Request flows

### Super Admin login

1. The user submits username and password through the owner login UI.
2. The browser sends the login request to `/api/owner?action=login` over HTTPS.
3. The server loads the owner record from the vault and verifies the submitted password against the stored salt and PBKDF2 hash.
4. The server applies account-level failed-login throttling.
5. If verification succeeds, the server obtains/validates the legacy data-service session through the signed service bridge.
6. Only after the required checks succeed does the server issue the encrypted owner-session cookie.
7. Subsequent protected requests validate the cookie, its expiry/audience and the account's session version before proceeding.

### Staff PIN login

1. An authorized administrator creates or manages a staff account and its access scope.
2. The staff member opens the assigned login link and submits the PIN.
3. The server validates the link/account state and PIN; PIN verification is server-side.
4. The server issues a staff session cookie.
5. Requests use that session and are checked against role, assigned class and administrator scope before data is returned or changed.

### Protected API request

1. Browser calls an application API endpoint.
2. The server reads the appropriate session cookie.
3. Session integrity, expiration and revocation/version state are checked.
4. The authorization layer checks role and scope for the requested operation.
5. The server calls the data service using server-side credentials/signatures where required.
6. The API returns the permitted result; unauthenticated or unauthorized requests are rejected.

## Passwords, PINs, cookies and tokens

### Owner password

The owner password is not stored as plaintext. The implementation derives a hash using Web Crypto PBKDF2 with SHA-256, a per-account salt, 210,000 iterations and a 256-bit output. Password verification is performed server-side.

### Failed login throttling

Owner authentication uses a persisted account-level attempt counter and a 15-minute window. The implementation limits repeated attempts and resets the counter after successful authentication. Review the current source before changing the policy or assuming it protects every login path identically.

### Owner session cookie

The owner session cookie is named `__Host-raport_owner_session`. It is configured with:

- `Path=/`
- `HttpOnly`
- `Secure`
- `SameSite=Lax`
- `Max-Age` based on the session lifetime

The owner session lifetime is eight hours. The encrypted session payload includes the legacy data-service token needed by the server bridge; the browser does not receive that token as a standalone bearer token. Session validation also checks the account's session-version state to support invalidation.

### Staff session

Staff PIN authentication issues a separate staff session cookie (the implementation uses `raport_pin_session`). Its validity and permissions are handled by the staff authentication and authorization code, rather than by the Super Admin password flow.

### Service-to-service credentials

The application uses separate server-side credentials for different boundaries:

| Credential/token | Purpose |
|---|---|
| Owner session cookie | Authenticates the owner browser session |
| Legacy data-service token | Server-side identity/session for compatibility with the data service |
| Staff PIN session cookie | Authenticates operational staff sessions |
| Ed25519-signed JWT | Authorizes Vercel/server to call the Supabase Edge Function |
| HMAC signature | Authenticates signed RPC requests to the legacy service |
| Environment secrets | Store private keys, proxy keys and session-encryption material on the server |

These values are not interchangeable. Do not expose private keys, proxy keys, session-encryption keys, owner bootstrap credentials, or production cookies in frontend code, source control, logs, or client-visible API responses.

## Owner vault and database controls

Owner records are stored in the `raport_owner_vault` table. The SQL migration enables Row Level Security, revokes direct access from `anon` and `authenticated`, and grants access to the `service_role` used by the trusted server-side function.

The Edge Function validates the signed request JWT, including issuer/audience and expiry, before vault operations. The request JWT is short-lived (30 seconds). Vault writes use a version field to help prevent stale updates from overwriting newer records.

## Environment configuration

The source's `.env.example` documents these server-side variables:

- `RAPORT_PROXY_KEY`
- `RAPORT_OWNER_PRIVATE_KEY`
- `RAPORT_OWNER_SESSION_KEY`
- `RAPORT_OWNER_VAULT_URL`
- `RAPORT_OWNER_BOOTSTRAP`

Set production values only in the hosting provider's server-side environment/secret manager. Do not commit real values. Frontend variables (for example, variables exposed through a `VITE_` prefix) must never contain private credentials.

## Roles and authorization

Authentication establishes the user's identity; authorization is enforced separately. Staff access is constrained by role and assignments such as teacher, homeroom teacher, or administrator scope. Administrator scopes in the application include Mukim, Full Day SMP, and Full Day SMA. Check `server/access.ts`, `server/administratorScopes.ts`, and `server/pinAuth.ts` when changing these rules.

## Security review checklist

- Keep password/PIN verification and secret handling server-side.
- Keep owner, staff, and service-to-service tokens distinct.
- Require HTTPS in production and retain secure cookie attributes.
- Verify expiry, audience, session version/revocation and authorization scope on protected requests.
- Keep Supabase RLS enabled and service-role credentials server-side only.
- Rotate exposed secrets immediately; never paste production secrets into issues or commits.
- Test failed login throttling, invalid/expired sessions, logout/revocation, role boundaries and direct API access.
- Review root and `sites/` copies together if modules are duplicated across deployment targets.

## Source references

- `server/ownerAuth.ts`
- `server/ownerVault.ts`
- `server/ownerBridge.ts`
- `server/pinAuth.ts`
- `server/pinSecurity.ts`
- `server/access.ts`
- `server/administratorScopes.ts`
- `server/loginLinks.ts`
- `server/proxyClient.ts`
- `api/owner.ts`
- `api/raport.ts`
- `supabase/functions/raport-owner-vault/index.ts`
- `supabase/owner-vault.sql`
- `.env.example`
- `docs/architecture.md`

This document is a code-based architecture summary, not a penetration-test report or guarantee that a deployed environment is configured securely.
