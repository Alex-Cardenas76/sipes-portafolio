# Spec Delta

## MODIFIED Requirements

### Requirement: Participant Types Location
Participant DTOs SHALL be declared in the feature's `types/` folder or, when consumed by more than one capability, in `src/types/`. Inline type declarations inside `api/` adapters SHALL NOT be used. The `ParticipanteConPrendas` projection SHALL live in `src/types/` because both `pedidos` and `participantes` consume it.

#### Scenario: Adding a participant field
- **WHEN** a new field is added to a participant DTO
- **THEN** the interface is updated in `types/` or `src/types/`, not declared inline in the API adapter

#### Scenario: Participant projection consumed by two capabilities
- **WHEN** a participant projection is needed by more than one capability
- **THEN** it is declared once in `src/types/` and imported from there

### Requirement: No Cross-Feature Internal Coupling
The `participantes` feature SHALL NOT import from another feature's internals. Garment writes SHALL go through the feature's own `api/` adapter and its own Server Actions: `actionCrearPrenda` SHALL be owned by this feature, and the initial garment created together with a participant SHALL go through the same adapter. Types needed from another domain SHALL be imported from `src/types/`.

#### Scenario: Initial garment creation
- **WHEN** a participant is created with an initial garment
- **THEN** the garment write goes through the participantes adapter rather than an inline call

#### Scenario: Adding a garment from the participant view
- **WHEN** a garment is added from a participant's interface
- **THEN** it invokes the participantes feature's own Server Action

#### Scenario: A group type is needed
- **WHEN** a participant component needs a pedido group type
- **THEN** it imports that type from `src/types/` and not from the `pedidos` feature