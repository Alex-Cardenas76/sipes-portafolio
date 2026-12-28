# clientes Specification

## Purpose

Registro de clientes y de sus contactos, independiente de los pedidos.

## Requirements

### Requirement: Customer Registration Independent Of Orders
Un cliente SHALL poder registrarse sin un pedido (D-06). Crear y editar clientes y contactos corresponde a Administrador y Recepcionista; todos los roles pueden consultarlos.

#### Scenario: Cliente nuevo
- **WHEN** Recepción registra un cliente
- **THEN** queda disponible para elegirlo al crear un pedido

### Requirement: Document Rules By Type
`CLUB` SHALL registrarse solo con RUC; un equipo informal sin RUC contrata mediante una persona `PARTICULAR` con DNI; `PROMOCION` conserva DNI o RUC (D-05, R-C01). El tipo de cliente es uno de `COLEGIO`, `PROMOCION`, `CLUB`, `EMPRESA` o `PARTICULAR`.

#### Scenario: Club sin RUC
- **WHEN** se intenta registrar un `CLUB` con DNI
- **THEN** la operación se rechaza

### Requirement: Optional Document For Individuals
El número de documento SHALL ser opcional solo para clientes `PARTICULAR`; para los demás tipos es obligatorio (CHECK `cliente_documento_obligatorio_segun_tipo`).

#### Scenario: Cliente particular sin documento
- **WHEN** se registra un cliente `PARTICULAR` sin número de documento
- **THEN** se acepta; para cualquier otro tipo la base lo rechaza (migración aplicada en producción el 2026-12-03)

### Requirement: Contacts With Exactly One Principal
Cada cliente SHALL tener contactos y exactamente uno principal (R-C02); un pedido solo puede elegir un contacto del mismo cliente (`Pedido.contactoClienteId`, R-C13). La representación declarada de un contacto la verifica solo Administración (`POST /api/clientes/:id/contactos/:contactoId/verificar-representacion`).

#### Scenario: Contacto de otro cliente
- **WHEN** un pedido elige un contacto que pertenece a otro cliente
- **THEN** la base lo rechaza

### Requirement: Customers Are Deactivated, Not Deleted
Los clientes SHALL desactivarse y reactivarse solo por Administración; no se borran (R-C16, D-20).

#### Scenario: Desactivar un cliente
- **WHEN** Administración desactiva un cliente
- **THEN** sus pedidos e historial se conservan

## Trazabilidad

D-05, D-06, D-20; `clientes.md`; migraciones `20261022000002_sin_borrado_usuarios_clientes`, `20261127000000_dni_opcional_cliente` (aplicada en producción el 2026-12-03); `Backend/src/modules/1-nucleo-comercial/clientes/`. Producción (2026-12-03): 12 clientes.
