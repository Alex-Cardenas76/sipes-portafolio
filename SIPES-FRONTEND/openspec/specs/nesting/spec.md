# nesting Specification

## Purpose

Define the Nesting domain of the taller (workshop): assigning pedido groups to a nesting roll, registering the TIF output files produced by the nesting software, and reporting fabric consumption per pedido and per tela. This capability also carries the parsing and physical-limit rules for TIF file names.

## Requirements

### Requirement: Single HTTP Layer
The feature SHALL have exactly one HTTP layer under `api/`, built on the shared primitives from `src/lib/api/http`, so that every call inherits the absolute backend base URL and bearer authentication. A parallel layer that issues raw requests SHALL NOT exist.

#### Scenario: Nesting endpoint consumed
- **WHEN** any nesting endpoint is called
- **THEN** the call goes through the single `api/` layer and carries the session token

#### Scenario: Second HTTP layer detected
- **WHEN** a `services/` folder or any other module issues its own backend requests
- **THEN** the change is rejected and its logic is moved into the single `api/` layer

### Requirement: Nesting File Layout
The feature SHALL use the canonical feature layout: `actions/`, `api/`, `components/`, `types/` and `utils/`. `api.ts` and `types.ts` SHALL NOT exist as loose files at the feature root, and no folder outside the canonical set SHALL be introduced.

#### Scenario: Module moved
- **WHEN** the HTTP adapter or the type declarations are relocated
- **THEN** they live in `api/` and `types/` respectively, and all importers are updated in the same change

### Requirement: Nesting Contract
The frontend SHALL consume `GET /api/nestings`, `GET /api/nestings/{id}`, `POST /api/nestings`, `POST /api/nestings/{id}/partes`, `POST /api/nestings/{id}/archivos`, `POST /api/archivos/subir?carpeta=tifs` for binary upload and `GET /api/consumo-tela/pedido/{pedidoId}`. Linking a TIF file SHALL be a two-step operation: binary upload followed by record registration.

#### Scenario: Linking a TIF file
- **WHEN** a TIF file is linked to a nesting session
- **THEN** the file is uploaded to the `tifs` folder as `FormData` and then registered against the session

#### Scenario: Consumption report requested
- **WHEN** fabric consumption is requested for a pedido
- **THEN** the report is read through the consumption endpoint and rendered with meters, rib meters and yield percentage

### Requirement: Assignable Pedido Rule
Only pedidos whose `DISENO` and `LISTA` blocks are both `CERRADO` SHALL be offered for assignment to a nesting roll. The rule SHALL be evaluated from the real block state returned by the backend.

#### Scenario: Blocks closed
- **WHEN** a pedido has both DISENO and LISTA closed
- **THEN** it is listed as assignable

#### Scenario: A block still open
- **WHEN** a pedido has DISENO or LISTA open
- **THEN** it is not offered for assignment

### Requirement: TIF Filename Parsing
The system SHALL parse TIF file names matching `^SUBLITEX_([^_]+)_([^_]+)_(\d{1,3})x(\d+)_(\d+)de(\d+)\.tiff?$` (case-insensitive) to extract tela code, color, width, length and the file's position within its series.

#### Scenario: Well-formed name
- **WHEN** a file named `SUBLITEX_AZUL_ROJO_180x120_2de5.tiff` is registered
- **THEN** tela, color, 180 cm width, 120 cm length and position 2 of 5 are extracted

#### Scenario: Unparseable name
- **WHEN** a file name does not match the pattern
- **THEN** the frontend reports that the metadata could not be read and does not invent values

### Requirement: Physical Limits
The nesting session SHALL enforce physical limits: a roll length of at most 5 meters and a width of at most 180 centimeters. A length above the limit SHALL be rejected with an unprocessable-entity style validation, and a series position greater than the series total SHALL be rejected.

#### Scenario: Length above the limit
- **WHEN** a TIF longer than 5 meters is registered
- **THEN** the frontend rejects it with a readable message naming the limit

#### Scenario: Position beyond the series total
- **WHEN** a file declares position 7 in a series of 5
- **THEN** the frontend rejects the registration

### Requirement: No Duplicated Domain Types
The feature SHALL declare each domain type exactly once, in `types/`. Interface declarations inside the HTTP layer or a service module SHALL NOT duplicate types already present in `types/`.

#### Scenario: Duplicate type names
- **WHEN** two differently named types describe the same payload
- **THEN** they are consolidated into a single declaration in `types/`

### Requirement: No Cross-Feature Internal Imports
The feature SHALL consume the catalog API through the shared `catalogos` capability's public adapter rather than reaching into another feature's internals. Reading attributes SHALL reuse the existing catalog contract instead of issuing its own duplicate request.

#### Scenario: Tela catalog needed
- **WHEN** the nesting flow needs the tela catalog
- **THEN** it reuses the catalogos capability's attribute adapter

### Requirement: Client Hook Placement
Client-side data-fetching hooks SHALL live in a `hooks/` folder inside the feature and SHALL declare `"use client"`. Hooks SHALL NOT be placed at the feature root.

#### Scenario: Client hook added
- **WHEN** a client hook is added to the feature
- **THEN** it lives in `hooks/`, declares `"use client"`, and has at least one consumer

### Requirement: No Dead Code
Every module in the feature SHALL have at least one consumer. Hooks, adapters, types and components with no importers SHALL be removed rather than retained.

#### Scenario: Unused modal detected
- **WHEN** a modal component has no importers
- **THEN** it is deleted along with the API layer only it depended on

#### Scenario: Unused hook detected
- **WHEN** a client hook has no importers
- **THEN** it is deleted rather than left in the feature root

### Requirement: Interoperable Naming
Public names exported by the feature SHALL use a single consistent naming convention per entity. Two conventions for the same entity SHALL NOT coexist.

#### Scenario: Naming unified
- **WHEN** a session entity is exported
- **THEN** it is exported under one name and all consumers use it

### Requirement: Workshop Route Visibility
The `/taller` route and its nesting controls SHALL be presented according to the shared role declaration: the entry point SHALL be offered to the roles assigned nesting permissions, and the controls inside the view SHALL follow the same declaration.

#### Scenario: Role with nesting permissions
- **WHEN** a user whose role is assigned nesting permissions opens `/taller`
- **THEN** the sessions, roll assignment, TIF linking and consumption views are available

#### Scenario: Role without nesting permissions
- **WHEN** a user's role is not assigned nesting permissions
- **THEN** the entry point is not offered to that role, and any operation the backend refuses is surfaced with its rejection message
