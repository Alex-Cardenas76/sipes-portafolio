# session-security Specification

## Purpose

Define how the authenticated session is established, stored, read and destroyed, and the rules that prevent the JWT from leaking into the browser. The session is the trust boundary between the Next.js server and the SIPES backend, so its storage and its read path are constrained to server-only modules.

## Requirements

### Requirement: Server-Only Token Storage
The JWT SHALL be persisted in a secure HTTP-only cookie named `sipes_token`, written by the login Server Action. The cookie SHALL use `sameSite: "lax"`, `path: "/"`, `httpOnly: true`, a `maxAge` of 8 hours, and `secure: true` in production. The raw token SHALL NOT be stored in `localStorage`, `sessionStorage` or any client-readable store.

#### Scenario: Successful login
- **WHEN** a user logs in successfully
- **THEN** the backend access token is written to the `sipes_token` cookie with the attributes above
- **AND** the user is redirected to the authenticated area

#### Scenario: Production environment
- **WHEN** the cookie is issued with `NODE_ENV=production`
- **THEN** the `secure` flag is set

### Requirement: Server-Only Session Access
Session access SHALL be provided by `src/lib/auth/session.ts`. `getSessionToken()` SHALL read the cookie through `cookies()` from `next/headers`, making it usable only from server contexts. Client components SHALL NOT read the cookie directly.

#### Scenario: Server read
- **WHEN** a Server Component or Server Action needs the token
- **THEN** it calls `getSessionToken()` from the session module

#### Scenario: Client needs the token
- **WHEN** a client component would need the raw token
- **THEN** this is a design violation; the token is never exposed to the client

### Requirement: Zero Token Leak
The raw JWT SHALL NOT appear in rendered HTML, SHALL NOT be passed to client components through props, and SHALL NOT be embedded in any client-readable payload. Only non-sensitive derived data (user id, name, email, role) MAY cross the server boundary.

#### Scenario: Server renders a view
- **WHEN** a Server Component renders markup for an authenticated user
- **THEN** the output contains no trace of the raw token

#### Scenario: Session data passed to a client component
- **WHEN** session information is needed in an interactive component
- **THEN** only the decoded non-sensitive identity fields are passed, never the token

### Requirement: Structural Token Validation
`getUserFromToken()` SHALL decode the JWT payload and validate that it contains the required identity fields (`id`, `email`, `nombre`, `rol`). It SHALL return the typed session user on success and `null` on any structural failure. Signature verification, expiry and revocation SHALL remain the responsibility of the backend; the frontend SHALL NOT claim cryptographic validation it does not perform.

#### Scenario: Well-formed token
- **WHEN** the cookie contains a JWT whose payload carries all required fields
- **THEN** `getUserFromToken()` returns the decoded session user

#### Scenario: Malformed token
- **WHEN** the cookie is absent, not a JWT, or the payload lacks required fields
- **THEN** `getUserFromToken()` returns `null` instead of throwing

### Requirement: Single Source of Truth for the Role Type
The session role SHALL be typed with the canonical `RolUsuario` union, not as a bare `string`. A feature SHALL NOT redeclare the role enumeration.

#### Scenario: Reading the session
- **WHEN** the session user is decoded
- **THEN** the `rol` field carries the `RolUsuario` union type

#### Scenario: Role enumeration needed
- **WHEN** any feature needs the list of valid roles
- **THEN** it imports the shared union instead of redeclaring it

### Requirement: Route Protection
Authenticated areas SHALL be protected by verifying the presence of a valid session in the layout that guards the route group, redirecting unauthenticated users to the login route. The login route SHALL redirect already-authenticated users away from the form.

#### Scenario: Unauthenticated user opens a dashboard route
- **WHEN** no valid session cookie is present
- **THEN** the user is redirected to the login route before any protected content renders

#### Scenario: Authenticated user opens the login route
- **WHEN** a valid session cookie is present
- **THEN** the user is redirected to the authenticated area

### Requirement: Role-Driven Visibility
The frontend SHALL decide, from the session role, what each role is shown and can operate. Navigation entries, routes' affordances and controls SHALL be derived from a single role-to-permission declaration rather than from ad-hoc role comparisons scattered across components. Role configuration SHALL NOT be duplicated: one declaration drives labels, visibility and enabled state.

#### Scenario: Navigation rendered for a role
- **WHEN** the shell renders navigation for an authenticated user
- **THEN** the entries shown are derived from that user's role through the shared declaration

#### Scenario: Control visibility for a role
- **WHEN** a component renders an operational control
- **THEN** it is shown or hidden based on the shared role declaration rather than on a locally hardcoded role list

#### Scenario: Backend authority
- **WHEN** a user performs an action the backend refuses for their role
- **THEN** the rejection is surfaced gracefully; the frontend's visibility rules are a usability layer and the backend remains the authority on permissions

### Requirement: Public Token-Based Portal
Participant self-service SHALL be reachable through a token-based public route that requires no session cookie. The route SHALL be dynamically rendered, SHALL derive the token from the URL, and SHALL map backend status codes to distinct user-facing messages for an expired or revoked link versus a non-existent one.

#### Scenario: Valid token
- **WHEN** a participant opens the portal with a valid token
- **THEN** the route renders their data without establishing a session

#### Scenario: Expired or revoked token
- **WHEN** the backend answers with a gone status
- **THEN** the route explains that the link expired or was revoked

#### Scenario: Unknown token
- **WHEN** the backend answers with a not-found status
- **THEN** the route explains that the link does not exist

### Requirement: Session Termination
Logout SHALL delete the `sipes_token` cookie with the same path and cookie attributes used to create it, and SHALL navigate the browser away from the authenticated area.

#### Scenario: User logs out
- **WHEN** a user triggers logout
- **THEN** the session cookie is deleted server-side and the browser is redirected to the login route
