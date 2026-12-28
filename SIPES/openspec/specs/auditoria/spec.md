# auditoria Specification

## Purpose

Registro de cambios inmutable, notificaciones internas y solicitudes de cambio.

## Requirements

### Requirement: Immutable Change Log
Toda escritura de BK1, BK2 y BK3 SHALL quedar en `RegistroCambio` con el usuario autenticado y el origen (`USUARIO`, `CLIENTE_ENLACE` o `SISTEMA`), dentro de la misma transacción. El registro no admite `UPDATE` ni `DELETE` (R-L) y no contiene archivos binarios ni secretos.

#### Scenario: Acción por enlace
- **WHEN** el cliente edita su Lista con el token
- **THEN** el registro conserva el origen `CLIENTE_ENLACE`

### Requirement: Internal Notifications Only
Las notificaciones SHALL ser internas (D-14); no hay WhatsApp, GoHighLevel ni correo de avisos. Los tipos son `PREPARACION_LISTA_DISENO`, `PREPARACION_PARA_REVISION`, `PREPARACION_OBSERVADA`, `PREPARACION_APROBADA`, `PRODUCCION_FINALIZADA`, `RECOJO_ENTREGADO`, `BLOQUE_REABIERTO`, `ENLACE_EXPIRADO` y `PEDIDO_CANCELADO`.

#### Scenario: Marcar como leída
- **WHEN** un usuario marca una notificación
- **THEN** solo afecta las que ve por destinatario y visibilidad (`PATCH .../:id/leida`, `PATCH .../leidas`)

### Requirement: Notifications Scoped To An Order
La API SHALL admitir `pedidoId` en la consulta y en el marcado individual o masivo, con los mismos filtros por destinatario y visibilidad que la bandeja personal.

#### Scenario: Vista dentro del pedido
- **WHEN** se consulta con `pedidoId`
- **THEN** solo salen las notificaciones de ese pedido que el usuario puede ver

### Requirement: Change Requests
Recepción SHALL poder crear solicitudes de cambio sobre un pedido (`POST /api/pedidos/:pedidoId/solicitudes-cambio`); pasan de `ABIERTA` a `ATENDIDA` (`POST /api/solicitudes-cambio/:id/atender`) y no se borran (R-M).

#### Scenario: Atender dos veces
- **WHEN** se atiende una solicitud ya `ATENDIDA`
- **THEN** se rechaza

## Trazabilidad

D-14, D-30; R-L, R-M; `Backend/src/modules/5-auditoria/`; pruebas `notificaciones.spec.ts`, `pruebas-cierres-auditoria.ts`, `pruebas-entrega-notificaciones.ts`. Producción (2026-12-03): 506 registros de cambio.
