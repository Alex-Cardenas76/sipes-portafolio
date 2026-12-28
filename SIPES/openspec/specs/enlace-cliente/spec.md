# enlace-cliente Specification

## Purpose

Portal público por token para que el cliente arme su Lista, y archivos fuente que conserva Recepción.

## Requirements

### Requirement: Single Shared Link Per Order
Un pedido SHALL tener un solo enlace compartido, de siete días por defecto; renovarlo revoca el anterior (D-03). Emitir (`POST /api/pedidos/:pedidoId/enlace-cliente`) y revocar (`PATCH .../revocar`) corresponde a Administrador y Recepcionista.

#### Scenario: Renovar el enlace
- **WHEN** Recepción emite un enlace nuevo
- **THEN** el anterior responde 410

### Requirement: Public Access By Token
Las rutas `/api/publico/lista/:token/...` SHALL funcionar sin sesión y solo con el pedido derivado del token: lectura de la lista, tallas, ubicaciones, atributos, diseños e imagen de versión; alta, edición y baja de participantes, prendas, excepciones y personalizaciones; y confirmar la Lista. Las lecturas públicas devuelven la configuración del diseño pero no el corte (D-46).

#### Scenario: Token revocado o vencido
- **WHEN** se usa un token revocado o vencido
- **THEN** la respuesta es 410

#### Scenario: Escritura fuera del pedido
- **WHEN** un cliente intenta modificar un registro de otro pedido con su token
- **THEN** la operación se rechaza

### Requirement: Closing The List
El cliente o Recepción, por indicación del cliente, SHALL poder confirmar y cerrar la Lista; se registra el canal (`RECEPCIONISTA`, `CLIENTE_ENLACE` o `SISTEMA`) y el actor (D-04).

#### Scenario: Cierre por enlace
- **WHEN** el cliente confirma desde el portal
- **THEN** el cierre queda registrado con canal `CLIENTE_ENLACE`

### Requirement: Link Expiry Notice Without Timer
El aviso `ENLACE_EXPIRADO` NO SHALL usar temporizador: se crea una sola vez por enlace la primera vez que Recepción consulta sus notificaciones tras el vencimiento (D-30).

#### Scenario: Primera consulta tras el vencimiento
- **WHEN** Recepción consulta notificaciones después de vencido el enlace
- **THEN** se crea el aviso una sola vez

### Requirement: Source Documents
Recepción SHALL conservar el archivo fuente que le pasó el cliente (`POST /api/pedidos/:pedidoId/documentos-fuente`, tipos `PDF`, `EXCEL`, `IMAGEN`, `OTRO`, con `nota` opcional); todos los roles lo leen y lo descargan. Los documentos fuente son inmutables (R-L).

#### Scenario: Subida con nota
- **WHEN** Recepción sube un documento con `nota`
- **THEN** la nota queda guardada con el documento

## Trazabilidad

D-03, D-04, D-30, D-46; `Backend/src/modules/2-operacion-prendas/enlace-cliente/`, `documentos-fuente/`; `docs/ia/PORTAL_PUBLICO_EJEMPLOS.md`. Pendiente: probar el portal con un enlace de cliente real y un producto real (`PLAN_PRODUCCION.md` fase 6).
