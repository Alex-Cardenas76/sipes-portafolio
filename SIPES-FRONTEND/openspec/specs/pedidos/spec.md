# pedidos Specification

## Purpose

Define the Pedidos domain: the contract with the backend for creating and reading pedidos, groups, colors, participants, designs, production blocks and the commercial module (tariffs, confirmations, payments, shipping), the pedido state machine, the production BOM and proforma calculations, and the client-side validation rules. This is the core operational capability of the application.

## Requirements

### Requirement: Pedido State Machine
A pedido SHALL only occupy one of the following states:

`BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION`, `EN_REVISION`, `EN_PRODUCCION`, `ENTREGADO`, `CERRADO`, `CANCELADO`.

Transitions SHALL follow the sequence `BORRADOR` → `EN_CONFIGURACION` → `EN_RECOLECCION` → `EN_REVISION` → `EN_PRODUCCION` → `ENTREGADO` → `CERRADO`. `CANCELADO` SHALL be reachable from any non-terminal state. Any other transition SHALL be rejected by the backend and surfaced gracefully by the frontend.

#### Scenario: Forward transition
- **WHEN** an operator advances a pedido from `EN_RECOLECCION` to `EN_REVISION`
- **THEN** the change is applied through the estado endpoint and the affected routes are revalidated

#### Scenario: Illegal transition
- **WHEN** an operator requests a transition the backend does not allow
- **THEN** the frontend displays the normalized rejection and the pedido keeps its previous state

#### Scenario: Cancellation
- **WHEN** a pedido is cancelled
- **THEN** it reaches `CANCELADO` and no further forward transition is offered

### Requirement: Production Readiness Gate
The transition to `EN_PRODUCCION` SHALL only be offered when the three production blocks (`DISENO`, `LISTA`, `COMERCIAL`) are all `CERRADO`. The evaluation SHALL be computed from the real block state returned by the backend, not from a locally cached or optimistic value.

#### Scenario: All blocks closed
- **WHEN** `DISENO`, `LISTA` and `COMERCIAL` are all `CERRADO`
- **THEN** `listoParaProduccion` evaluates to true and the transition to `EN_PRODUCCION` is enabled

#### Scenario: A block remains open
- **WHEN** at least one block is not closed
- **THEN** the pending block types are reported and the transition to `EN_PRODUCCION` stays disabled

### Requirement: Pedido and Group Read Contract
The frontend SHALL consume:
- `GET /api/pedidos` with optional `estado` and `clienteId` filters.
- `GET /api/pedidos/{id}` for the detail view.
- `GET /api/grupos/{id}` and `PUT /api/grupos/{id}` for group updates.
- `PATCH /api/grupos/{id}/politica` for numbering policy changes.

A pedido list item SHALL carry `id`, `codigo`, `cliente`, an optional `vendedora`, `estado`, `totalPrendas`, an optional `tiempoDias`, `fechaPedido` and `fechaCompromiso`.

#### Scenario: Filtered list
- **WHEN** the operator filters the list by state and client
- **THEN** both filters are sent to the backend and the backend performs the filtering

#### Scenario: Group numbering policy
- **WHEN** an operator changes a group's numbering policy
- **THEN** the change is sent through the dedicated politica endpoint

### Requirement: Numbering Policy
A group SHALL declare a numbering policy of either `LIBRE` or `UNICA`. The frontend SHALL expose both values, SHALL send the selected value to the backend, and SHALL NOT infer or override the policy locally.

#### Scenario: Group set to UNICA
- **WHEN** a group is configured with `UNICA`
- **THEN** the policy is persisted through the politica endpoint and reflected in the group configuration

### Requirement: Color Validation
A color SHALL have a non-empty trimmed name and a `codigoHex` matching `^#([0-9A-F]{6})$` with uppercase hexadecimal digits. CMYK components SHALL be rounded and clamped to the range 0–100. The frontend SHALL validate these before submitting and SHALL capture backend rejections gracefully.

#### Scenario: Valid color
- **WHEN** a color is submitted with name `Rojo` and hex `#FF0000`
- **THEN** the color is accepted by the frontend validation and created

#### Scenario: Malformed hex
- **WHEN** a color is submitted with a hex value that does not match the required pattern
- **THEN** the frontend rejects the submission with an actionable message and does not call the backend

#### Scenario: Out-of-range CMYK
- **WHEN** a CMYK component is submitted outside 0–100
- **THEN** the value is clamped into range before being sent

### Requirement: Pedido Creation Contract
Creating a pedido SHALL require a `clienteId` and a `fechaCompromiso`. The creation SHALL be performed by a Server Action that revalidates the pedidos list and the new detail route. Creating a cliente from within the pedido flow SHALL be supported through a dedicated action that revalidates both `/pedidos` and `/clientes`.

#### Scenario: Pedido created
- **WHEN** an operator creates a pedido with a client and a commitment date
- **THEN** the pedido is created and the list and detail routes are revalidated

#### Scenario: Missing client
- **WHEN** the creation form has no client selected
- **THEN** the action rejects the submission with a readable message

### Requirement: Production Summary and BOM
The frontend SHALL expose the backend production summary for a pedido and SHALL compute the proforma locally as pure functions in `utils/`. The computation SHALL be: `base` is the sum over groups of `cantidadContratada` times the product tariff; `recargoTallas` is the sum over the size histogram times the size surcharge tariff; `totalSinIgv` is `base` plus `recargoTallas`; `adelanto` is 50% of `totalSinIgv`; `saldo` is `totalSinIgv` minus `adelanto`.

#### Scenario: Tariff found for every concept
- **WHEN** all product and size surcharges resolve to a tariff
- **THEN** the proforma reports `encontrada: true` for each lookup and the totals are exact

#### Scenario: Missing tariff
- **WHEN** a concept has no matching tariff
- **THEN** the lookup reports `encontrada: false` and the UI surfaces the gap instead of silently pricing at zero

#### Scenario: Advance and balance
- **WHEN** a proforma total is computed
- **THEN** the advance equals 50% of the total and the balance equals the total minus the advance

#### Scenario: Tariff lookup strategy
- **WHEN** a surcharge concept is resolved
- **THEN** a `RECARGO_TALLA` tariff is matched exactly and other tariff types fall back to a fuzzy concept match

### Requirement: Production Blocks and Versions
Each pedido SHALL expose blocks of type `DISENO`, `LISTA` and `COMERCIAL`, each in state `ABIERTO` or `CERRADO`. A block SHALL only be closed when its active version has been acknowledged by the areas that own it, and reopening SHALL require a `motivoReapertura` of at least 5 characters after trimming. The frontend SHALL surface the pending-acknowledgement list so the workshop alert is actionable.

#### Scenario: Closing a block
- **WHEN** an operator closes a block whose version has the required acknowledgements
- **THEN** the block becomes `CERRADO` and records who closed it and when

#### Scenario: Reopening without a valid reason
- **WHEN** an operator attempts to reopen a block with a motivo shorter than 5 characters
- **THEN** the frontend rejects the submission with a readable message

#### Scenario: Pending acknowledgements
- **WHEN** versions exist with `pendienteDiseno` or `pendienteProduccion`
- **THEN** the endpoint returning pending versions is consumed and the count plus alert flag are displayed

#### Scenario: Already acknowledged
- **WHEN** an acknowledgement is submitted for a version that was already acknowledged by that area
- **THEN** the response reports `yaAcusado: true` and the UI does not duplicate the entry

### Requirement: Design Lifecycle
A design SHALL be in one of the states `BORRADOR`, `PROPUESTO`, `APROBADO`, `RECHAZADO`. Designs SHALL be uploaded through the file endpoint using `FormData` and SHALL support deletion by path.

#### Scenario: Design uploaded
- **WHEN** a design file is uploaded for a pedido
- **THEN** the file is sent as `FormData` to the upload endpoint targeting the `mockups` folder

#### Scenario: Design approved
- **WHEN** a design moves to `APROBADO`
- **THEN** the approving user and timestamp are recorded and shown in the design view

### Requirement: Commercial Module Contract
The commercial domain SHALL consume `GET /api/comercial/tarifas/vigentes` for pricing; `GET`/`POST`/`PATCH`/`DELETE` on `/api/comercial/pedidos/{id}/envio` for shipping; `GET /api/comercial/pedidos/{id}/confirmaciones` plus `POST .../confirmacion` for confirmations; `GET`/`POST`/`DELETE` on `/api/comercial/pedidos/{id}/pagos` for payments; and `GET /api/pedidos/{id}/resumen-produccion` for the production summary.

#### Scenario: Confirmation registered
- **WHEN** an operator registers a commercial confirmation
- **THEN** it is created through the confirmacion endpoint and the commercial views are revalidated

### Requirement: Commercial Enumerations and Payment Validation
Payment method SHALL be one of `YAPE`, `PLIN`, `TRANSFERENCIA`, `EFECTIVO`. Receipt type SHALL be one of `BOLETA`, `FACTURA`, `NOTA_VENTA`, `NINGUNO`. A recorded payment SHALL have an amount strictly greater than zero.

#### Scenario: Payment recorded
- **WHEN** a payment is recorded with a positive amount and a valid payment method
- **THEN** the payment is created and the balance view is revalidated

#### Scenario: Non-positive payment
- **WHEN** a payment amount is zero or negative
- **THEN** the frontend rejects the submission with a readable message

### Requirement: Shipping Validation
Shipping SHALL require `nombreCompleto` of at least 2 characters, `dni` of at least 7, `celular` of at least 9, `ciudad` of at least 2 and `agencia` of at least 2 characters. `email` SHALL be optional but SHALL match `^[^\s@]+@[^\s@]+\.[^\s@]+$` when provided.

#### Scenario: Complete shipping data
- **WHEN** all required shipping fields pass their minimum lengths and the optional email is valid
- **THEN** the shipping record is created or updated

#### Scenario: Invalid email
- **WHEN** an email is provided that does not match the required pattern
- **THEN** the frontend rejects the submission with a readable message

### Requirement: Personalizations
Personalizations SHALL be created with `POST /api/personalizaciones` and removed with `DELETE /api/personalizaciones/{id}`, and each SHALL reference a prenda, an ubicacion and its content.

#### Scenario: Personalization added
- **WHEN** a personalization is added to a prenda at a given location
- **THEN** it is created through the personalizaciones endpoint and the prenda view is revalidated

### Requirement: Audit Trail
Pedido changes SHALL be queryable through `GET /api/registros-cambio` filtered by `pedidoId`, `entidad`, `origen` and `limit`, and through `GET /api/pedidos/{id}/bitacoras`. Records SHALL distinguish change origin (`USUARIO`, `PARTICIPANTE`, `SISTEMA`, `GHL`) and SHALL expose human-readable previous and new values.

#### Scenario: Audit trail viewed
- **WHEN** an operator opens the audit trail of a pedido
- **THEN** records are rendered with the origin, the author and readable before/after values

### Requirement: Silent Error Swallowing Prohibited
Read adapters SHALL NOT swallow errors by returning an empty array or `null` on failure. A failed read SHALL propagate as a `SipesApiError` or be surfaced through the `loadData` result so the view can render an error state.

#### Scenario: Block read fails
- **WHEN** the backend fails to return blocks for a pedido
- **THEN** the failure is surfaced as an error state and never rendered as "no blocks exist"

### Requirement: Single Catalog Access Path
Catalog reads needed by the pedidos domain (tipos de producto, tallas, atributos, clientes) SHALL go through the shared catalog and client API layers. Duplicate declarations of the same endpoint with divergent paths or laxer types SHALL NOT exist; one capability owns each endpoint.

#### Scenario: Tipo de producto lookup
- **WHEN** the pedidos flow needs the list of product types
- **THEN** it calls the catalogos API at the canonical `/api/catalogos/tipos-producto` path
- **AND** no divergent path such as `/api/tipos-producto` is used

#### Scenario: Client search
- **WHEN** the pedidos flow searches clients
- **THEN** it reuses the clientes API contract, including query trimming and encoding
