# clientes Specification

## Purpose

Define the Clientes domain: the operational CRM contract for listing, searching, creating, editing and deleting clients, the client's role in the pedido flow, and the rules governing what the frontend validates and what the backend owns.

## Requirements

### Requirement: Client Read and Write Contract
The frontend SHALL consume `GET /api/clientes` with an optional trimmed and encoded `q` parameter, `GET /api/clientes/{id}`, `POST /api/clientes`, `PATCH /api/clientes/{id}` and `DELETE /api/clientes/{id}`. A client SHALL expose `id`, `tipo`, `tipoDocumento`, `numeroDocumento`, `nombreFacturacion`, optional `nombreComercial`, optional `direccion`, optional `distrito`, optional `provincia`, optional `departamento`, optional `observaciones`, a `contactos` list, optional `ghlContactId`, `activo`, `creadoEn` and `actualizadoEn`. Reads SHALL be performed from Server Components through `loadData`; writes SHALL go through Server Actions. The write payload SHALL NOT include `tipoComprobante` or a single `representante` field; contact data SHALL travel exclusively through `contactos`.

#### Scenario: Client list read
- **WHEN** the clients page loads
- **THEN** the list is read server-side through the clients API adapter and the typed result is rendered

#### Scenario: Client detail not found
- **WHEN** the client read fails or returns no record
- **THEN** the route responds with not-found instead of rendering an empty detail view

### Requirement: Client Type Enumeration
A client type SHALL be one of `COLEGIO`, `PROMOCION`, `CLUB`, `EMPRESA`, `PARTICULAR`. The enumeration, and the `TipoDocumentoCliente` (`DNI` | `RUC`) it drives, SHALL be declared once in `lib/clientes/types.ts` and reused by every view, modal, filter and label mapping.

#### Scenario: Type filter rendered
- **WHEN** the type filter or a type badge is rendered
- **THEN** the options and labels come from the shared type definition, not from a local duplicate

### Requirement: Document Type Follows Client Type
`PARTICULAR` clients SHALL always use a fixed `DNI` document; `EMPRESA` and `COLEGIO` clients SHALL always use a fixed `RUC` document; `CLUB` and `PROMOCION` clients SHALL let the operator choose between `DNI` and `RUC`. Changing the client type SHALL reset `tipoDocumento` to the type's fixed value (or a default when selectable) and clear `numeroDocumento`. Changing `tipoDocumento` for a `CLUB`/`PROMOCION` client SHALL clear `numeroDocumento` and update the input mask/label. `nombreComercial` SHALL only be shown and sendable when `tipoDocumento` is `RUC`.

#### Scenario: Switching from PARTICULAR to EMPRESA
- **WHEN** the operator changes the client type from `PARTICULAR` to `EMPRESA`
- **THEN** the document type switches to `RUC`, the previously entered DNI is cleared, and the commercial name field becomes available

#### Scenario: Switching document type for a CLUB
- **WHEN** the operator changes a `CLUB` client's document type from `DNI` to `RUC`
- **THEN** the document number field is cleared and its mask/label switch to RUC's 11-digit format

### Requirement: Single Route Helper per Client Type
The frontend SHALL consume `/api/catalogos/tipos-producto` for product types and SHALL NOT introduce divergent aliases such as `/api/tipos-producto` for the same resource. Each backend resource SHALL have exactly one canonical path per capability, and consumers of that resource SHALL reuse the owning capability's adapter.

#### Scenario: Canonical catalog path
- **WHEN** any feature needs the list of product types
- **THEN** every consumer calls the same canonical catalog endpoint

### Requirement: Client Validation
Creating or updating a client SHALL require a `tipo`, a `tipoDocumento`, and a `numeroDocumento` matching `^\d{8}$` when `tipoDocumento` is `DNI` or `^\d{11}$` when it is `RUC`. `nombreFacturacion` SHALL be required and non-empty after trimming; its label SHALL read "Nombre completo" when `tipoDocumento` is `DNI` and "Razón social" when it is `RUC`. Optional fields (`nombreComercial`, `direccion`, `distrito`, `provincia`, `departamento`, `observaciones`) SHALL be trimmed and sent as `null` when empty, never as empty strings. This validation SHALL be mirrored on the client before submission and re-enforced in the Server Action as the authority.

#### Scenario: Optional field left blank
- **WHEN** an optional field such as direction or observations is left blank
- **THEN** the field is sent as `null` instead of an empty string

#### Scenario: Document number mismatch
- **WHEN** `numeroDocumento` does not match the digit count required by the selected `tipoDocumento`
- **THEN** the submission is rejected client-side with a readable message before any request is sent

### Requirement: Contact List and Principal Contact
Every client except `PARTICULAR` SHALL carry at least one entry in `contactos`, each with `nombreCompleto` and at least one of `telefono` or `email`, and exactly one entry marked `esPrincipal: true`. The UI SHALL disable removing a contact row when only one remains, and marking a row as principal SHALL automatically unmark every other row. A `PARTICULAR` client SHALL NOT show the contacts section; the frontend SHALL build a single synthetic contact from the client's own name, phone and email (`esPrincipal: true`, `recibeComprobante: false`) instead of asking the operator to manage a contacts list. Any view that previously rendered a single `representante` field SHALL instead render the contact whose `esPrincipal` is `true` (falling back to the first contact when none is marked, which SHALL NOT happen for a valid record).

#### Scenario: Minimum one contact
- **WHEN** an operator removes contacts down to the last remaining row
- **THEN** the remove action is disabled for that row

#### Scenario: Principal exclusivity
- **WHEN** an operator marks a different contact row as principal
- **THEN** every other row is unmarked automatically

#### Scenario: PARTICULAR client contact
- **WHEN** a `PARTICULAR` client is submitted
- **THEN** the payload's `contactos` array contains exactly one synthetic entry built from the top-level name/phone/email fields

#### Scenario: Detail view principal contact
- **WHEN** a client detail or list row is rendered
- **THEN** it shows the contact whose `esPrincipal` is `true`, not a separate `representante` field

### Requirement: Field-Level Backend Error Mapping
When `POST/PATCH /api/clientes` responds `400` with a class-validator `{ "message": string[] }` body, the frontend SHALL parse each message's leading field token (including nested `contactos.<index>.<field>` paths) and surface it next to the corresponding input, instead of only showing a generic banner with the raw array joined as text.

#### Scenario: Backend validation error
- **WHEN** the backend rejects a submission with a message like `numeroDocumento must match /^\d{8}$/ regular expression`
- **THEN** the error is shown under the document number field, not as a standalone alert

#### Scenario: Unrecognized error shape
- **WHEN** the backend error does not match any known field pattern
- **THEN** the message falls back to the generic error banner so it is never silently dropped

### Requirement: Delete Constraint Enforcement
A client that has pedidos SHALL NOT be deletable. The frontend SHALL state this constraint in the confirmation dialog AND the backend SHALL be the authority that rejects the deletion; the frontend SHALL NOT present the constraint as satisfied without the backend's confirmation.

#### Scenario: Client with pedidos
- **WHEN** an operator attempts to delete a client that has pedidos
- **THEN** the backend rejects the deletion and the frontend displays the rejection in the confirmation dialog

### Requirement: Uniform Action Error Typing
All Server Actions of the feature SHALL catch errors as `unknown` and narrow them consistently. A mix of `any` and `unknown` in the same action module SHALL NOT exist.

#### Scenario: Action error handling
- **WHEN** any client action handles a failure
- **THEN** it narrows the error consistently and returns the shared action result contract

### Requirement: Client KPIs
The client detail SHALL derive operational counts from the client's pedidos: in-progress SHALL count pedidos whose state is neither `CERRADO` nor `CANCELADO`, and completed SHALL count `CERRADO` pedidos. Pedido states SHALL be compared using the canonical `EstadoPedido` union rather than a bare string with a cast.

#### Scenario: In-progress count
- **WHEN** a client has pedidos in `BORRADOR` and `EN_PRODUCCION`
- **THEN** both count as in-progress

#### Scenario: Typed state comparison
- **WHEN** a pedido state is compared for KPI purposes
- **THEN** the comparison uses the canonical state union without a type assertion

### Requirement: Server-Side Filtering
Every list filter SHALL be applied by the backend through query parameters. The frontend SHALL NOT fetch the complete collection in order to filter it in memory.

#### Scenario: Type filter applied
- **WHEN** the operator filters by client type
- **THEN** the filter is sent to the backend as a query parameter
- **AND** the full client list is not fetched to filter locally

### Requirement: Pedido Link Resolution
A client detail SHALL link to each pedido. When a pedido has a `codigo`, the link SHALL use the code as the route identifier; when it does not, the link SHALL fall back to the id, and the fallback SHALL be presented readably rather than as a truncated raw id.

#### Scenario: Pedido with code
- **WHEN** a client has a pedido with a code
- **THEN** the link navigates using that code

#### Scenario: Pedido without code
- **WHEN** a client has a pedido without a code
- **THEN** the link navigates using the id and shows a readable label

### Requirement: Debounced Search Navigation
The client search input SHALL debounce router navigation instead of pushing a route change on every keystroke.

#### Scenario: User types a query
- **WHEN** a user types several characters in the search field
- **THEN** a single navigation occurs after the debounce interval
