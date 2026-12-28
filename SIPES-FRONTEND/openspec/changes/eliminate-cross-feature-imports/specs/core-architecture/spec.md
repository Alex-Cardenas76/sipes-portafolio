# Spec Delta

## MODIFIED Requirements

### Requirement: Feature Isolation
A feature SHALL NOT import files from the internals of a sibling feature. Code required by more than one feature SHALL be promoted to a declared shared home: visual components to `src/components/ui/`, transversal domain models to `src/types/`, and server-only transversal services to `src/lib/`. Features MAY freely consume transversal modules under `src/lib/` and base components under `src/components/`. Transversal modules under `src/lib/` SHALL NOT import from `src/features/`; a shared module owns the types it needs.

#### Scenario: Component needed by two features
- **WHEN** a visual component is required by more than one feature
- **THEN** it is promoted to `src/components/ui/` instead of being duplicated or cross-imported

#### Scenario: Cross-feature import detected
- **WHEN** a change introduces an import from `features/<other>/components`, `features/<other>/api`, `features/<other>/actions` or `features/<other>/types`
- **THEN** the change is rejected and the shared code must be promoted first

#### Scenario: Transversal data model needed
- **WHEN** a domain model is used by several features
- **THEN** it is declared in `src/types/` and imported from there

#### Scenario: Service needed by several features
- **WHEN** a server-only service or its adapter is used by several features
- **THEN** it is declared under `src/lib/` and imported from there

#### Scenario: Transversal module imports a feature
- **WHEN** a module under `src/lib/` imports from `src/features/`
- **THEN** the change is rejected; the shared module owns the types it needs instead of borrowing them from a feature

#### Scenario: Shared symbol has two import paths
- **WHEN** a promoted symbol would be re-exported from its original location so that existing imports keep working
- **THEN** all consumers are updated to the single shared path instead