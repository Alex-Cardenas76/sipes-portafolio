# Spec Delta

## MODIFIED Requirements

### Requirement: Catalog Read Contract
The frontend SHALL consume `GET /api/catalogos/tipos-producto`, `GET /api/catalogos/tallas` optionally filtered by `tipoProductoId`, `GET /api/catalogos/atributos` with values embedded, and `GET /api/catalogos/ubicaciones`. These reads SHALL have a single owner: a transversal catalog module under `src/lib/` that also declares their DTOs. The `catalogos` feature SHALL consume that module and SHALL NOT redeclare the reads or their types.

Tariff management SHALL remain owned by the `catalogos` feature: `GET /api/comercial/tarifas` optionally filtered by `tipo`, `GET /api/comercial/tarifas/:id`, `POST /api/comercial/tarifas`, `PATCH /api/comercial/tarifas/:id` and `DELETE /api/comercial/tarifas/:id`.

#### Scenario: Load all catalogs
- **WHEN** the catalogos view loads
- **THEN** it reads the product types, attributes and locations through the transversal catalog module and the tariffs through the feature's own adapter

#### Scenario: Sizes filtered by product type
- **WHEN** sizes are requested for a specific product type
- **THEN** the request sends `tipoProductoId` as a query parameter

#### Scenario: Another feature needs a catalog
- **WHEN** a feature outside `catalogos` needs product types, sizes, attributes or locations
- **THEN** it imports the transversal catalog module instead of declaring its own adapter for the same endpoint