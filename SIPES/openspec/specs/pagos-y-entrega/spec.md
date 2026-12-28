# pagos-y-entrega Specification

## Purpose

Pagos con saldo calculado, anulación por contrapartida y datos de entrega por modalidad.

## Requirements

### Requirement: Payments Are Append-Only
Un pago SHALL tener monto mayor que cero y comprobante opcional; no se edita ni se borra (R-I). Los medios son `EFECTIVO`, `TRANSFERENCIA`, `YAPE`, `PLIN`, `TARJETA` y `OTRO`. Registrar corresponde a Administrador, Recepcionista y Despacho (`POST /api/pedidos/:pedidoId/pagos`); `GET .../comercial` informa el estado comercial.

#### Scenario: Pago no positivo
- **WHEN** se registra un pago de 0 o menos
- **THEN** se rechaza

### Requirement: Balance Never Overdrawn By Concurrency
Los pagos simultáneos SHALL no superar nunca el subtotal pendiente (bloqueo de fila y transacción).

#### Scenario: Dos pagos a la vez
- **WHEN** dos pagos que juntos exceden el saldo se registran a la vez
- **THEN** solo uno prospera

### Requirement: Payment Voiding By Counter-Entry
Un pago mal registrado SHALL anularse con una contrapartida negativa ligada al original y con motivo escrito (R-I26, D-19); la registran Recepción o Administración solo antes de cerrar Comercial. Un pago no se anula dos veces y una anulación no se anula; la lista marca el original como anulado.

#### Scenario: Doble anulación
- **WHEN** se anula un pago ya anulado
- **THEN** se rechaza

#### Scenario: Comercial cerrado
- **WHEN** se intenta anular un pago con Comercial cerrado
- **THEN** se rechaza (D-29)

### Requirement: Advance And Balance
El adelanto exigido SHALL ser el porcentaje del total del documento y los pagos anteriores cuentan completos (D-55). Si el total sube, falta la diferencia hasta el nuevo adelanto; si baja, se conserva lo pagado y lo que exceda el adelanto cuenta a favor del saldo; si lo pagado supera el total se informa `excedente` y Administración lo resuelve a mano, sin devolución automática. `saldo` nunca es negativo. Un pedido ya pagado por completo o con excedente no admite más pagos.

#### Scenario: Total baja
- **WHEN** el total pasa de 1000 a 900 con 450 pagados
- **THEN** el adelanto queda cubierto y el saldo es 400

#### Scenario: Pago sobre un pedido saldado
- **WHEN** se paga un pedido ya cubierto
- **THEN** responde 400 «ya está pagado por completo»

### Requirement: Delivery Data By Modality
Los datos de entrega SHALL declarar la modalidad `RECOJO_EN_LOCAL`, `ENVIO_LOCAL` o `ENVIO_PROVINCIA`; un envío a provincia exige los campos de rotulado completos y la entrega a la agencia se registra (`POST/PATCH .../entrega/agencia`, `PATCH .../entrega/guia`). Recepción escribe los datos (`PUT`); Despacho puede consultar y operar la entrega.

#### Scenario: Provincia con rotulado incompleto
- **WHEN** se despacha a provincia con campos de rotulado faltantes
- **THEN** se rechaza

### Requirement: Pickup Code And Key Handover
`codigoRecojo` SHALL escribirlo Recepción; el sistema no lo genera. La clave se entrega con `POST .../entrega/clave-entregada`, que exige el `codigoRecojo`, una confirmación `FIRMADA` y pagos que cubran el subtotal (D-28). El recojo en local exige el nombre y el DNI de 8 dígitos de la persona autorizada a recoger.

#### Scenario: Clave sin pago completo
- **WHEN** se entrega la clave sin que los pagos cubran el subtotal
- **THEN** responde 409 «La clave no se entrega con saldo pendiente»

#### Scenario: Clave sin confirmación firmada
- **WHEN** se entrega la clave sin una confirmación `FIRMADA`
- **THEN** responde 409

#### Scenario: Recojo sin DNI
- **WHEN** se registra un recojo sin nombre o con un DNI que no tiene 8 dígitos
- **THEN** responde 400

### Requirement: Entregado By Authorized Roles
`DESPACHO`, `RECEPCIONISTA` y `ADMINISTRADOR` pueden dar por entregado el pedido (recojo y envío, este último tras la agencia) (D-13, migración `20261108000000_entrega_por_recepcion`).

#### Scenario: Operario intenta entregar
- **WHEN** `OPERARIO_PRODUCCION` llama a `POST /api/pedidos/:id/entregar`
- **THEN** la respuesta es 403

## Trazabilidad

D-13, D-19, D-28, D-29, D-55; migraciones `20261022000001_pago_anulacion`, `20261111000005_adelanto_saldo`, `20261108000000_entrega_por_recepcion`, `20261103000000_ubicacion_entrega`; `Backend/src/modules/1-nucleo-comercial/comercial/pago.service.ts`, `adelanto-saldo.ts`, `entrega/`.
