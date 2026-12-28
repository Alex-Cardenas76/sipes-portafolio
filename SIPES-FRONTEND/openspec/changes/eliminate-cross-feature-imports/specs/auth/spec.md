# Spec Delta

## MODIFIED Requirements

### Requirement: Logout Contract
Logout SHALL be performed by a Server Action declared in the transversal authentication module under `src/lib/auth/`, not inside a feature, because the shared layouts of both the dashboard and the pedido views consume it. The action SHALL delete the session cookie and, after deletion, the browser SHALL be navigated to the login route.

#### Scenario: Logout from the dashboard
- **WHEN** a user logs out from the main sidebar
- **THEN** the session cookie is deleted and the browser lands on the login route

#### Scenario: Logout from a pedido view
- **WHEN** a user logs out from the pedido sidebar
- **THEN** the session cookie is deleted and the browser lands on the login route

#### Scenario: Shared layout imports logout
- **WHEN** a shared layout under `src/components/layout/` wires the logout control
- **THEN** it imports the action from `src/lib/auth/` rather than from a feature

### Requirement: Session User Projection
The session user type SHALL be declared in the transversal authentication module under `src/lib/auth/` and SHALL expose `id`, `email`, `nombre` and `rol`. The `rol` field SHALL be typed with the canonical `RolUsuario` union rather than as a bare string, so that role checks in the UI are exhaustive and type-safe. The `auth` feature SHALL NOT remain the owner of this type.

#### Scenario: Session decoded
- **WHEN** the session is decoded for a consumer
- **THEN** the role is typed as `RolUsuario` and consumers do not need a cast

#### Scenario: Session module reads its own type
- **WHEN** the session helper decodes the token
- **THEN** it uses the type declared in `src/lib/auth/` without importing from a feature