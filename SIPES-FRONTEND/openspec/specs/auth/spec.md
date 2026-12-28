# auth Specification

## Purpose

Define the Autenticación domain: the login and logout contract with the backend, the session cookie issuance, the session user projection, and the boundary conditions that authentication deliberately does not cover.

## Requirements

### Requirement: Login Contract
Login SHALL be performed by a Server Action that posts credentials to `POST /api/auth/login` and receives an `accessToken` plus a session user. This is the only backend call that legitimately bypasses the shared authenticated HTTP client, because no session exists yet at that point. The action SHALL then issue the session cookie and redirect the user to the authenticated area.

#### Scenario: Valid credentials
- **WHEN** a user submits valid credentials
- **THEN** the backend access token is issued as the session cookie and the user is redirected to the authenticated area

#### Scenario: Invalid credentials
- **WHEN** the backend rejects the credentials
- **THEN** the login form shows a readable message and the form remains available for correction

### Requirement: Login Bypass Documentation
Any module that issues a raw request instead of using the shared HTTP client SHALL document why. The base URL used by such a module SHALL be resolved consistently with the shared client, including per-request resolution and trailing-slash normalization.

#### Scenario: Unauthenticated endpoint adapter
- **WHEN** an adapter calls an endpoint that must work without a session
- **THEN** the file documents the reason for bypassing the shared client and resolves the base URL the same way

### Requirement: Session Cookie Issuance
The login action SHALL write the token to the `sipes_token` cookie with `httpOnly`, `sameSite: "lax"`, `path: "/"`, a max age of 8 hours and `secure` in production, as defined by the `session-security` capability.

#### Scenario: Cookie attributes
- **WHEN** the login action issues the session cookie
- **THEN** every cookie attribute matches the session capability contract

### Requirement: Logout Contract
Logout SHALL be performed by a Server Action that deletes the session cookie and SHALL be reachable from the main navigation of both the dashboard and the pedido views. After deletion, the browser SHALL be navigated to the login route.

#### Scenario: Logout from the dashboard
- **WHEN** a user logs out from the main sidebar
- **THEN** the session cookie is deleted and the browser lands on the login route

#### Scenario: Logout from a pedido view
- **WHEN** a user logs out from the pedido sidebar
- **THEN** the session cookie is deleted and the browser lands on the login route

### Requirement: Session User Projection
The session user SHALL expose `id`, `email`, `nombre` and `rol`. The `rol` field SHALL be typed with the canonical `RolUsuario` union rather than as a bare string, so that role checks in the UI are exhaustive and type-safe.

#### Scenario: Session decoded
- **WHEN** the session is decoded for a consumer
- **THEN** the role is typed as `RolUsuario` and consumers do not need a cast

### Requirement: Current User Endpoint
`GET /api/auth/me` SHALL be the contract for reading the authenticated user's own profile. An adapter for it SHALL either have a consumer or be removed.

#### Scenario: Unused profile adapter
- **WHEN** the profile adapter has no consumers
- **THEN** it is removed rather than shipped as dead code

### Requirement: Authentication Establishes Identity Only
Authentication SHALL establish identity and SHALL NOT attempt to resolve permissions. The session role SHALL be exposed to the frontend so that each capability can shape its own visibility, while the backend remains the authority on what a role is actually permitted to do.

#### Scenario: Role reaches the frontend
- **WHEN** a capability needs to decide what to show
- **THEN** it reads the session role and applies the shared role declaration

#### Scenario: Backend refuses an operation
- **WHEN** the backend rejects an operation for the current role
- **THEN** the rejection is surfaced to the user and no frontend check is presented as a security guarantee

### Requirement: No Cryptographic Claims
The frontend SHALL NOT claim to validate the token's signature, expiry or revocation. It SHALL only verify the structural presence of the required payload fields and SHALL document that the backend remains the authority for token validity.

#### Scenario: Expired token reaches the frontend
- **WHEN** an expired token still carries a structurally valid payload
- **THEN** the frontend may decode it, but every backend call made with it is rejected by the backend and the rejection is surfaced
