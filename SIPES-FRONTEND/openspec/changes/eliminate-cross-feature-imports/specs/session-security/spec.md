# Spec Delta

## MODIFIED Requirements

### Requirement: Single Source of Truth for the Role Type
The canonical `RolUsuario` union, its `RolConfig` metadata and the role registry SHALL be declared in the transversal authentication module under `src/lib/auth/`. The session role SHALL be typed with that union, not as a bare `string`. No feature SHALL redeclare the role enumeration, and the `usuarios` feature SHALL NOT remain the owner of the union.

#### Scenario: Reading the session
- **WHEN** the session user is decoded
- **THEN** the `rol` field carries the `RolUsuario` union type

#### Scenario: Role enumeration needed
- **WHEN** any feature needs the list of valid roles or their labels
- **THEN** it imports the shared union and registry from `src/lib/auth/` instead of redeclaring them

#### Scenario: Registry completeness
- **WHEN** a role is added to the union
- **THEN** its metadata is required in the registry, because the registry is keyed by the full union