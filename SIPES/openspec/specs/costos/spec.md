# costos Specification

## Purpose

Versiones de costos del pedido: de ellas toman sus importes la proforma y la confirmación.

## Requirements

### Requirement: Costs Live In A Versioned Record
Los importes de un pedido SHALL vivir en una versión de costos (`CostosPedido`, estados `BORRADOR`, `CONFIRMADO`, `REEMPLAZADO`), no en la proforma ni en la confirmación (D-51). Se calcula sola al cerrar Lista y Diseño (`POST /api/pedidos/:pedidoId/costos/calcular`); el cálculo automático nunca interrumpe el cierre.

#### Scenario: Cierre sin tarifa
- **WHEN** al cerrar un bloque falta una tarifa o ya hay costos
- **THEN** el cierre continúa y no se calculan costos

### Requirement: Reception Review
Recepción SHALL poder revisar la versión, agregar adicionales, descuentos autorizados o envío (`POST /api/costos/:id/items`), cambiar precios acordados con motivo, autor y fecha (`PATCH .../items/:itemId`) y confirmar (`POST .../confirmar`). Un concepto calculado por el sistema (`origen SISTEMA`) no se quita ni cambia de cantidad: se corrige en la Lista o el Diseño. Los tipos de ítem son `PRODUCTO`, `RECARGO`, `ADICIONAL`, `ENVIO`, `OTRO` y `DESCUENTO`.

#### Scenario: Cambiar un precio sin motivo
- **WHEN** se cambia el precio de un concepto calculado sin motivo
- **THEN** se rechaza

#### Scenario: Confirmar con ajustes pendientes
- **WHEN** se confirman costos con ajustes «Pendiente de revisar»
- **THEN** se rechaza

### Requirement: Confirmed Version Is Immutable
Una versión confirmada SHALL ser inmutable.

#### Scenario: Editar costos confirmados
- **WHEN** se edita una versión confirmada
- **THEN** se rechaza

### Requirement: Recalculation After Reopening
Reabrir Lista o Diseño SHALL reemplazar los costos vigentes y generar una versión nueva que hereda el porcentaje de adelanto. Un precio acordado sobre un concepto que sigue existiendo se mantiene con el precio anterior a la vista (`mantener`); sobre un concepto que ya no existe pasa como ajuste aparte sin aplicarse a otro (`quitar`) (D-52).

#### Scenario: Concepto desaparecido
- **WHEN** tras reabrir un concepto con precio acordado ya no existe
- **THEN** el ajuste queda pendiente de revisar y no se aplica a otro concepto

### Requirement: Advance Percentage
El adelanto SHALL ser un porcentaje del total, editable (`PATCH /api/costos/:id/adelanto`) y nunca menor al 50 % (D-34); el CHECK de la base admite de 0,01 a 100 a propósito.

#### Scenario: Adelanto del 40 %
- **WHEN** se fija un adelanto del 40 %
- **THEN** la API lo rechaza

### Requirement: Calculation Rules
El cálculo SHALL usar las tarifas vigentes: arquero con recargo propio salvo manga corta (D-33, D-49), obsequios y muestras a S/0, XXXL igual que XXL, acabados por prenda desde tarifas `ACABADO` (D-38), banderola a S/20 por metro lineal. El IGV no se incluye ni se suma (D-38). El redondeo es a dos decimales por línea.

#### Scenario: Arquero de manga corta
- **WHEN** hay un arquero de manga efectiva corta
- **THEN** no paga el recargo de arquero

## Trazabilidad

D-24, D-25, D-33, D-34, D-38, D-51, D-52; migraciones `20261111000000_costos_pedido`, `20261111000001_costos_recalculo`, `20261111000002_item_descuento_enum`; `Backend/src/modules/1-nucleo-comercial/comercial/costos/`. Decisiones de precio sin tomar: `PENDIENTES_CATALOGO_Y_PRECIOS.md`.
