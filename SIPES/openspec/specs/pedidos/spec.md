# pedidos Specification

## Purpose

El pedido, su máquina de diez estados, su cancelación y su entrega final.

## Requirements

### Requirement: Ten States
El estado del pedido SHALL ser uno de `BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION`, `EN_REVISION`, `EN_DISENO`, `COLA_PRODUCCION`, `EN_PRODUCCION`, `LISTO_PARA_ENTREGA`, `ENTREGADO` y `CANCELADO` (R-A05). El avance normal respeta el orden y no salta etapas (R-A06). `ENTREGADO` y `CANCELADO` son terminales (R-A11). `CERRADO` no es un estado global.

#### Scenario: Salto de etapa
- **WHEN** se pide pasar de `EN_RECOLECCION` a `COLA_PRODUCCION`
- **THEN** la función SQL de transición lo rechaza

### Requirement: Order Identity And Ownership
Todo pedido SHALL pertenecer a un cliente registrado, tener un código único legible e inmutable (R-A03) y un responsable interno recepcionista (R-A04). `fechaCompromiso`, si existe, es posterior a `fechaPedido` (R-A10, CHECK `pedido_fecha_compromiso_valida`). La ficha guarda `nombreProyecto`, `deporte`, `vendedorExterno` y `codigoLegado` (R-A13).

#### Scenario: Fecha de compromiso anterior
- **WHEN** se crea o actualiza un pedido con `fechaCompromiso` anterior a `fechaPedido`
- **THEN** el servicio y la base lo rechazan

### Requirement: Assigned Designers
`disenadorId` y `coDisenadorId` SHALL referenciar usuarios `DISENO` activos; el de apoyo exige principal y es distinto de él (R-A14).

#### Scenario: Co-diseñador sin principal
- **WHEN** se informa solo `coDisenadorId`
- **THEN** la base lo rechaza

### Requirement: Advance Requires Signed Confirmation And Paid Advance
El pedido SHALL NO avanzar a `EN_DISENO` sin una confirmación firmada y su adelanto completo (`adelantoExigido`): por defecto 50 % del total, editable pero nunca menor al 50 % (D-11, D-32, D-34). El mensaje de la base es «EN_DISENO exige confirmación firmada y adelanto completo». Pagar solo el adelanto no cierra Comercial.

#### Scenario: Avance sin confirmación firmada
- **WHEN** se pide pasar a `EN_DISENO` sin confirmación firmada
- **THEN** la transición se rechaza

#### Scenario: Avance sin adelanto
- **WHEN** se pide pasar a `EN_DISENO` con la confirmación firmada pero sin el adelanto cubierto
- **THEN** la transición se rechaza

### Requirement: Cancellation Limits
Cancelar (`POST /api/pedidos/:id/cancelar`, Administrador o Recepcionista, mediante `sipes_cancelar_pedido`) SHALL permitirse solo desde `BORRADOR`, `EN_CONFIGURACION`, `EN_RECOLECCION` o `EN_REVISION` (D-12) y exige un motivo escrito. Al cancelar se revoca el enlace del cliente, se registra el cambio y se crea el aviso `PEDIDO_CANCELADO` para Diseño y Operario de producción. Un cambio directo a `CANCELADO` fuera de esa función se rechaza.

#### Scenario: Cancelar en diseño
- **WHEN** se intenta cancelar un pedido `EN_DISENO`
- **THEN** la base responde «El pedido ya no puede cancelarse desde EN_DISENO»

#### Scenario: Cancelar sin motivo
- **WHEN** se cancela con el motivo vacío
- **THEN** la base responde «El motivo es obligatorio»

#### Scenario: Enlace del cliente
- **WHEN** se cancela un pedido con un enlace vigente
- **THEN** el enlace queda revocado

### Requirement: Final Delivery
`POST /api/pedidos/:id/entregar` SHALL poder ejecutarlo `DESPACHO`, `RECEPCIONISTA` o `ADMINISTRADOR` (D-13). Un pedido con regalos acordados NO SHALL marcarse `ENTREGADO` sin registrar su entrega (D-48). El envío se entrega solo tras confirmar la agencia.

#### Scenario: Regalo sin registrar
- **WHEN** se entrega un pedido con regalos acordados sin `EntregaRegalo`
- **THEN** la operación se rechaza

### Requirement: Visibility
Todos los roles autorizados SHALL ver todos los pedidos y clientes; no hay filtro por usuario (decisión del 2026-10-22).

#### Scenario: Listado
- **WHEN** cualquier rol lista pedidos
- **THEN** ve todos

## Trazabilidad

R-A01 a R-A14 de `Z_Nuevo/catalogo_reglas_v0.3.md`; D-11, D-12, D-13, D-23, D-34, D-48; `Backend/src/modules/1-nucleo-comercial/pedidos/`. Producción (2026-12-03): 7 pedidos (3 `ENTREGADO`, 1 `EN_DISENO`, 1 `EN_REVISION`, 1 `EN_RECOLECCION`, 1 `CANCELADO`).
