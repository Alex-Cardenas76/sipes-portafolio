# participantes Specification

## Purpose

Define the Participantes domain: the contract for registering participants within a pedido group, managing their tallas, prendas and exceptions, issuing and revoking their self-service links, bulk loading, and the public participant portal. It also defines the participant state machine and the auto-transition side effect on the parent pedido.

## Requirements

### Requirement: Participant State Machine
A participant SHALL be in one of the states `PENDIENTE`, `REGISTRADO`, `CONFIRMADO`. A participant moves from `PENDIENTE` to `REGISTRADO` when they complete the public form, and from `REGISTRADO` to `CONFIRMADO` when the confirmation action is invoked. Independently of state, a participant's link SHALL be revocable and regenerable.

#### Scenario: Manual confirmation
- **WHEN** an operator confirms a registered participant
- **THEN** the participant reaches `CONFIRMADO` and the confirmation timestamp is recorded

#### Scenario: Link revoked
- **WHEN** a participant's link is revoked
- **THEN** `enlaceRevocado` becomes true and the public portal rejects the token

### Requirement: Participant Read and Write Contract
The frontend SHALL consume `GET /api/participantes/{id}`, `PATCH /api/participantes/{id}`, `DELETE /api/participantes/{id}`, `POST /api/participantes/{id}/revocar-enlace`, `POST /api/participantes/{id}/regenerar-enlace` and `POST /api/participantes/{id}/confirmar`. Creation SHALL go through `POST /api/grupos/{grupoId}/participantes`.

#### Scenario: Participant detail loaded
- **WHEN** an operator opens a participant
- **THEN** the participant is read with its garments, colors, sizes, personalizations and exceptions

#### Scenario: Participant deleted
- **WHEN** an operator deletes a participant
- **THEN** the participant is removed and the group's participant list is revalidated

### Requirement: Participant Creation Validation
Creating a participant SHALL require a non-empty trimmed `nombrePersona` and a `grupoId`. An initial garment SHALL be created in the same action only when `prendaConfig.tipoProductoId` is supplied.

#### Scenario: Participant with initial garment
- **WHEN** an operator creates a participant and supplies a garment configuration
- **THEN** the participant and its initial garment are created and the group is revalidated

#### Scenario: Missing name
- **WHEN** the name is empty after trimming
- **THEN** the action rejects the submission with a readable message

### Requirement: Pedido Auto-Transition on First Participant
When the first participant is added to a group of a pedido still in `EN_CONFIGURACION`, the frontend SHALL request the transition of the parent pedido to `EN_RECOLECCION`. The transition SHALL be requested through the canonical estado endpoint and a failure SHALL NOT roll back the participant that was already created.

#### Scenario: First participant of a configuration pedido
- **WHEN** the first participant is created for a pedido in `EN_CONFIGURACION`
- **THEN** the frontend requests the transition to `EN_RECOLECCION`

#### Scenario: Transition rejected
- **WHEN** the backend rejects the transition
- **THEN** the participant remains created, the rejection is reported, and the UI shows a consistent state

### Requirement: Garment Contract
A garment (`Prenda`) SHALL reference its participant, group, product type, and SHALL carry the garment type `VENTA`, `OBSEQUIO` or `MUESTRA`, the gender `HOMBRE`, `MUJER`, `NINO`, `NINA` or `SIN_ESPECIFICAR`, an `esArquero` flag, an optional color, an optional printed name, an optional number, and size identifiers. The public and internal representations SHALL use the same enum types; a laxer `string` type SHALL NOT be used in the public DTO.

#### Scenario: Public garment read
- **WHEN** the public portal returns a garment
- **THEN** `tipoPrenda` and `genero` carry the same shared union types used internally

#### Scenario: Archer flag
- **WHEN** a garment is flagged as `esArquero`
- **THEN** the flag is sent to the backend and reflected in the garment view

### Requirement: Sizes and Exceptions
A garment SHALL be able to reference a size, a shorts size and a number. Exceptions SHALL be recorded per garment and attribute as a link between the garment, the attribute and the chosen attribute value, with an optional motive. These SHALL be consumed by the nesting and production flows.

#### Scenario: Garment with an exception
- **WHEN** a garment deviates from its group configuration
- **THEN** the exception records the attribute, the chosen value and the motive

### Requirement: Bulk Participant Loading
Bulk loading SHALL be performed through `POST /api/grupos/{grupoId}/prendas/carga-masiva` with at least one row. Each row SHALL require `nombre` and MAY provide `apodo`, `talla`, `tallaShort`, `numero`, `genero`, `tipoPrenda` and `esArquero`.

#### Scenario: Bulk load with rows
- **WHEN** an operator submits a bulk load with one or more valid rows
- **THEN** the rows are created for the group and the participant list is revalidated

#### Scenario: Empty bulk load
- **WHEN** the submitted file or row set contains no rows
- **THEN** the action rejects the submission with a readable message

### Requirement: WhatsApp Link Distribution
Group link generation SHALL be performed through `POST /api/grupos/{grupoId}/enlaces-whatsapp`, optionally restricted to pending participants only, and the results SHALL be surfaced for distribution.

#### Scenario: Links for pending participants only
- **WHEN** an operator requests links limited to pending participants
- **THEN** the request is sent with the pending-only flag and only pending participants are returned

### Requirement: Public Portal DTO
The public portal SHALL consume `GET /api/participantes/enlace/{token}` and return a participant projection that SHALL NOT include internal-only fields. It SHALL expose the participant, its group reference with `pedidoId`, `nombre` and `politicaNumeracion`, and its garments with personalizations and exception motives.

#### Scenario: Portal data exposure
- **WHEN** the public portal response is mapped to the client
- **THEN** no internal-only field is exposed to the public route

### Requirement: Participant Types Location
Participant DTOs SHALL be declared in the feature's `types/` folder. Inline type declarations inside `api/` adapters SHALL NOT be used.

#### Scenario: Adding a participant field
- **WHEN** a new field is added to a participant DTO
- **THEN** the interface is updated in `types/`, not declared inline in the API adapter

### Requirement: No Cross-Feature Internal Coupling
Creating a participant SHALL NOT call the pedidos API layer directly from inside the participantes feature. Cross-domain writes SHALL be expressed through an explicit, documented contract rather than an implicit inline call to a sibling feature's adapter.

#### Scenario: Initial garment creation
- **WHEN** a participant is created with an initial garment
- **THEN** the garment write goes through an explicit contract rather than an inline call into another feature's `api/` module
