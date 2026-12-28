# Spec Delta

## MODIFIED Requirements

### Requirement: No Cross-Feature Internal Imports
The feature SHALL NOT import from another feature's internals. Catalog reads SHALL go through the transversal catalog module under `src/lib/`, which owns both the adapters and their DTOs. Reading attributes SHALL reuse that module instead of issuing its own duplicate request.

#### Scenario: Tela catalog needed
- **WHEN** the nesting flow needs the tela catalog
- **THEN** it reuses the transversal catalog module's attribute adapter

#### Scenario: Catalog DTO needed
- **WHEN** a nesting action or component needs a catalog value type
- **THEN** it imports that type from the transversal catalog module and not from the `catalogos` feature