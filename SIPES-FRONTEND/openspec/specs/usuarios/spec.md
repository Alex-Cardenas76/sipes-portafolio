# usuarios Specification

## Purpose

Define the Usuarios domain: the administrative contract for managing operator accounts, the canonical role enumeration and its metadata, password management, and the access control that the role model declares.

## Requirements

### Requirement: Role Enumeration
A user role SHALL be one of `ADMINISTRADOR`, `COORDINADOR_OPERATIVO`, `VENDEDOR`, `VENDEDORA`, `COORDINADOR_CLIENTE`, `DISENO`, `PRODUCCION`. The enumeration SHALL be declared once as the canonical `RolUsuario` union and SHALL NOT be redeclared anywhere else in the codebase.

#### Scenario: Role consumed by a view
- **WHEN** a view needs to render or validate a role
- **THEN** it imports the canonical union rather than declaring its own copy

### Requirement: Role Metadata
Each role SHALL declare a human label, a description and a list of permissions through a single metadata registry keyed by the canonical union, so that the registry is exhaustively typed and a new role cannot be added without its metadata.

#### Scenario: New role introduced
- **WHEN** a role is added to the union
- **THEN** TypeScript requires its metadata entry, because the registry is keyed by the full union

### Requirement: User Read and Write Contract
The frontend SHALL consume `GET /api/auth` optionally filtered by `rol`, `GET /api/auth/{id}`, `POST /api/auth/register`, `PATCH /api/auth/{id}`, `DELETE /api/auth/{id}` and `PATCH /api/auth/{id}/password`. A user SHALL expose `id`, `email`, `nombre`, `rol`, `activo` and `creadoEn`. Reads SHALL be performed from Server Components through `loadData`; writes SHALL go through Server Actions that revalidate the `/usuarios` route.

#### Scenario: User list read
- **WHEN** the users page loads
- **THEN** the list is read server-side through the users API adapter

#### Scenario: User updated
- **WHEN** an operator updates a user
- **THEN** the change is persisted and the `/usuarios` route is revalidated

#### Scenario: User deactivated
- **WHEN** an operator toggles the active flag
- **THEN** the new state is persisted and the list reflects it after revalidation

### Requirement: User Validation
Creating a user SHALL require a non-empty trimmed `nombre`, an `email` containing `@`, a password of at least 6 characters and a `rol`. The email SHALL be lowercased and trimmed; `nombre` SHALL be trimmed; `activo` SHALL default to `true`. Updating a user SHALL reject a defined `nombre` that becomes empty after trimming.

#### Scenario: Short password
- **WHEN** a password shorter than 6 characters is submitted
- **THEN** the action rejects the submission with a readable message

#### Scenario: Email normalization
- **WHEN** an email is submitted with mixed case and surrounding whitespace
- **THEN** it is lowercased and trimmed before being sent

### Requirement: Password Change
Changing a user's password SHALL support two flows: a self-service flow that requires the current password, and an administrative flow that resets a password without it. Each flow SHALL be a single, distinctly named action. Duplicate actions for the same behavior SHALL NOT exist, and an action with no consumer SHALL be removed.

#### Scenario: Self-service password change
- **WHEN** an authenticated user changes their own password
- **THEN** the current password is required and verified

#### Scenario: Administrative password reset
- **WHEN** an administrator resets another user's password
- **THEN** the current password is not required

#### Scenario: Duplicate action detected
- **WHEN** two actions implement the same password change
- **THEN** one is removed and the survivor is distinctly named for its flow

### Requirement: Role-Driven Visibility
The `/usuarios` route and its controls SHALL be visible to the roles that the shared role declaration assigns user-management permissions to. The frontend SHALL NOT enforce access control itself: the backend is the authority on permissions, and the frontend's role checks exist to shape what each role sees and operates.

#### Scenario: Authorized role opens the route
- **WHEN** a user whose role is assigned user-management permissions opens `/usuarios`
- **THEN** the list and the management controls are rendered

#### Scenario: Role without user-management permissions
- **WHEN** a user's role is not assigned user-management permissions
- **THEN** the entry point is not offered to that role, and any mutation the backend refuses is surfaced with its rejection message

### Requirement: Types Location
User DTOs, including the password change input, SHALL be declared in the feature's `types/` folder rather than inline in the API adapter.

#### Scenario: Password input type
- **WHEN** the password change payload type is needed
- **THEN** it is imported from `types/` and not redeclared in the adapter
