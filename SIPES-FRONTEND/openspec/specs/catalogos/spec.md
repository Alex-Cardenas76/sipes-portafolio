# catalogos Specification

## Purpose

Define the Catálogos domain: the master data the rest of the application depends on (product types, sizes, attributes and their values, personalization locations, and commercial tariffs), the parent-child relationships between them, and the validation rules for creating and maintaining them.

## Requirements

### Requirement: Catalog Read Contract
The frontend SHALL consume `GET /api/catalogos/tipos-producto`, `GET /api/catalogos/tallas` optionally filtered by `tipoProductoId`, `GET /api/catalogos/atributos` with values embedded, `GET /api/catalogos/ubicaciones`, and the tariff endpoints `GET /api/comercial/tarifas` optionally filtered by `tipo`, `GET /api/comercial/tarifas/:id`, `POST /api/comercial/tarifas`, `PATCH /api/comercial/tarifas/:id` and `DELETE /api/comercial/tarifas/:id`.

#### Scenario: Load all catalogs
- **WHEN** the catalogos view loads
- **THEN** it reads the product types, attributes, locations and tariffs through the typed catalog adapters

#### Scenario: Sizes filtered by product type
- **WHEN** sizes are requested for a specific product type
- **THEN** the request sends `tipoProductoId` as a query parameter

### Requirement: Catalog Write Contract
Creating a product type SHALL use `POST /api/catalogos/tipos-producto`. Creating an attribute value SHALL use `POST /api/catalogos/atributos/{atributoId}/valores`, where the parent attribute SHALL be identified by the path segment only and SHALL NOT be duplicated in the request body.

#### Scenario: Attribute value created
- **WHEN** a new value is added to an attribute
- **THEN** the parent attribute is sent once, as the path segment

#### Scenario: Endpoint not exposed by the backend
- **WHEN** the backend answers with not-found or method-not-allowed for a catalog write endpoint
- **THEN** the frontend reports that the endpoint is not available in this backend version instead of showing a generic failure

### Requirement: Product Type Composition
A product type SHALL declare its physical composition as `camisetas`, `shorts` and `medias`, all non-negative integers, and at least one piece SHALL be required. Each count SHALL be floored and clamped to zero.

#### Scenario: Composition with a negative value
- **WHEN** a piece count is submitted as a negative or fractional number
- **THEN** it is floored and clamped to zero before being sent

#### Scenario: Empty composition
- **WHEN** all three piece counts are zero
- **THEN** the frontend rejects the submission with a readable message

### Requirement: Catalog Code Normalization
Catalog codes SHALL be trimmed and uppercased before submission, and internal whitespace SHALL be replaced with underscores. `codigo` and `nombre` SHALL both be required.

#### Scenario: Code with mixed case and spaces
- **WHEN** a code such as ` polo  azul ` is submitted
- **THEN** it is normalized to `POLO_AZUL` before being sent

#### Scenario: Missing code or name
- **WHEN** either the code or the name is empty after trimming
- **THEN** the frontend rejects the submission with a readable message

### Requirement: Size and Attribute Hierarchy
A size SHALL reference its product type through `tipoProductoId`. An attribute value SHALL reference its attribute through `atributoId`, and the attribute SHALL embed its values. These relationships SHALL be typed in `types/catalogo.ts`.

#### Scenario: Sizes grouped by product type
- **WHEN** sizes are rendered for a product type
- **THEN** only the sizes whose `tipoProductoId` matches are shown

#### Scenario: Attribute with embedded values
- **WHEN** an attribute is read
- **THEN** its values are available on the attribute payload without a second request

### Requirement: Attribute Classification
Attributes SHALL be classifiable into groups for presentation: patronage (`CORTE`, `CUELLO`, `MANGA`), fabrics (the `TELA` attribute), finishing (`ESCUDO`, `ACABADO`), and everything else. The classification SHALL be driven by attribute codes and SHALL render in a fixed, deterministic order.

#### Scenario: Attribute list rendering
- **WHEN** the attributes tab renders
- **THEN** patronaje appears first in the order CORTE, CUELLO, MANGA, followed by telas, acabados and the remaining attributes

#### Scenario: Fabric attribute resolution
- **WHEN** the fabric attribute is needed
- **THEN** it is resolved from the telas classification, falling back to the attribute coded `TELA`

### Requirement: Tariff Validation
A tariff SHALL declare a `tipo` from `PRODUCTO`, `RECARGO_TALLA`, `RECARGO_TELA`, `RECARGO_CUELLO`, `RECARGO_ACABADO`, `ADICIONAL`, `COSTO_INTERNO`; a non-empty `concepto`; a finite `valor` greater than or equal to zero; a valid `vigenteDesde` date; and, when present, a `vigenteHasta` strictly later than `vigenteDesde`. Dates SHALL be serialized as ISO strings, and empty `vigenteHasta` or `nota` SHALL be omitted rather than sent as empty strings.

#### Scenario: Open-ended tariff
- **WHEN** a tariff is created without `vigenteHasta`
- **THEN** the field is omitted from the payload and the tariff remains open-ended

#### Scenario: Inverted validity window
- **WHEN** `vigenteHasta` is not strictly later than `vigenteDesde`
- **THEN** the frontend rejects the submission with a readable message

#### Scenario: Non-finite value
- **WHEN** the tariff value is not a finite number or is negative
- **THEN** the frontend rejects the submission with a readable message

### Requirement: Derived Tariff State
The tariff state SHALL be derived from its dates and the active flag: `Inactiva` when not active, `Vencida` when `vigenteHasta` is in the past, `Futura` when `vigenteDesde` is in the future, and `Vigente` otherwise.

#### Scenario: Expired tariff
- **WHEN** a tariff has a `vigenteHasta` in the past and is active
- **THEN** it is presented as `Vencida`

### Requirement: Reference Price Resolution
A garment's reference price SHALL be resolved from active, currently valid tariffs whose `concepto`, compared case-insensitively, equals or is contained in either the garment's code or its name, in both directions. When no tariff matches, the reference price SHALL be reported as absent rather than as zero.

#### Scenario: Tariff matched by inclusion
- **WHEN** a tariff concept is a substring of a garment code
- **THEN** the tariff is used as the reference price

#### Scenario: No matching tariff
- **WHEN** no active and valid tariff matches the garment
- **THEN** the reference price column is shown as empty

### Requirement: Catalog Section Error Isolation
The catalogos view SHALL load its sections and SHALL aggregate failures per section, so that one failing endpoint still renders the sections that loaded successfully and reports which section failed.

#### Scenario: One section fails
- **WHEN** the tariff request fails while product types succeed
- **THEN** product types render, the tariff section reports its failure, and the page does not crash

### Requirement: No Dead Code in the Catalog API Layer
Every exported function in the catalog API layer SHALL have at least one consumer. Unused adapters SHALL NOT be shipped, and SHALL NOT be duplicated under a second name in another feature.

#### Scenario: Unused adapter detected
- **WHEN** an adapter has no consumers
- **THEN** it is removed, or the duplicated consumer is redirected to the owning capability's adapter

### Requirement: Tariff Form Accessibility
The tariff form modal SHALL expose the same dialog semantics and pending-state handling as every other modal in the application.

#### Scenario: Tariff modal opened
- **WHEN** the tariff modal becomes visible
- **THEN** it exposes `role="dialog"` and `aria-modal="true"` and is portaled to `document.body`

### Requirement: Design Tokens Over Literal Colors
Catalog components SHALL use the shared design tokens and CSS variables for colors. Literal hex color values SHALL NOT be embedded in component source.

#### Scenario: Component color defined
- **WHEN** a catalog component needs a color
- **THEN** it references a token or CSS variable instead of a literal hex value
