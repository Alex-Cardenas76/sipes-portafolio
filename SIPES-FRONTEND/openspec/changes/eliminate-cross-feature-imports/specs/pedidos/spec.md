# Spec Delta

## MODIFIED Requirements

### Requirement: Single Catalog Access Path
Catalog reads needed by the pedidos domain (tipos de producto, tallas, atributos, ubicaciones) SHALL go through the transversal catalog module. Client reads SHALL go through the `clientes` feature's adapter. Duplicate declarations of the same endpoint with divergent paths or laxer types SHALL NOT exist; one capability owns each endpoint.

#### Scenario: Tipo de producto lookup
- **WHEN** the pedidos flow needs the list of product types
- **THEN** it calls the canonical `/api/catalogos/tipos-producto` path through the transversal catalog module
- **AND** no divergent path such as `/api/tipos-producto` is used

#### Scenario: Client search
- **WHEN** the pedidos flow searches clients
- **THEN** it reuses the `clientes` adapter, including query trimming and encoding

#### Scenario: Duplicate catalog adapter detected
- **WHEN** a catalog endpoint has an adapter outside the transversal catalog module
- **THEN** it is removed and its consumers are redirected to the single owner

### Requirement: Pedido and Group Read Contract
The frontend SHALL consume:
- `GET /api/pedidos` with optional `estado` and `clienteId` filters.
- `GET /api/pedidos/{id}` for the detail view.
- `GET /api/grupos/{id}` and `PUT /api/grupos/{id}` for group updates.
- `PATCH /api/grupos/{id}/politica` for numbering policy changes.

A pedido list item SHALL carry `id`, `codigo`, `cliente`, an optional `vendedora`, `estado`, `totalPrendas`, an optional `tiempoDias`, `fechaPedido` and `fechaCompromiso`. The `pedidos` capability SHALL NOT declare adapters for catalog or client endpoints.

#### Scenario: Filtered list
- **WHEN** the operator filters the list by state and client
- **THEN** both filters are sent to the backend and the backend performs the filtering

#### Scenario: Group numbering policy
- **WHEN** an operator changes a group's numbering policy
- **THEN** the change is sent through the dedicated politica endpoint

#### Scenario: Pedido module declares a foreign endpoint
- **WHEN** an adapter in the pedidos feature targets a catalog or client endpoint
- **THEN** it is removed in favour of the owning capability's adapter

## ADDED Requirements

### Requirement: Shared Pedido Types
The `EstadoPedido` union and the `GrupoPedido` model SHALL be declared in `src/types/` because more than one capability consumes them, and SHALL NOT be re-exported from the `pedidos` feature. The `EstadoPedidoBadge` component SHALL live under `src/components/ui/` with its own style module, because the `clientes` capability renders it.

#### Scenario: A feature needs the pedido state union
- **WHEN** any feature needs to compare or render a pedido state
- **THEN** it imports `EstadoPedido` from `src/types/` and the badge from `src/components/ui/`

#### Scenario: The pedidos feature uses its own types
- **WHEN** a component inside `pedidos` needs `EstadoPedido` or `GrupoPedido`
- **THEN** it imports them from `src/types/` rather than through a local re-export