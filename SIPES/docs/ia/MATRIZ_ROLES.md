# Matriz de roles por endpoint

Generada por `Backend/test/integracion-bk1/matriz-roles.ts`: cada ruta se llama sin token, con un JWT inválido, con el JWT de un usuario que no existe y con un JWT válido de cada rol. La columna «Roles permitidos» sale de `@Roles`; el resultado muestra el estado HTTP que obtuvo cada rol con ids inexistentes y cuerpo vacío (403 = sin permiso; 400 o 404 = la autorización pasó y la petición no era válida).

Roles: `ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION`, `DESPACHO`. En «Resultado», cada par es la inicial del rol y el estado: AD, RE, DI, OP y DE.

| Método | Ruta | Roles permitidos | Resultado |
| --- | --- | --- | --- |
| `PATCH` | `/api/auth/:id/activar` | sin @Roles (el servicio puede restringir) | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `POST` | `/api/auth/:id/cambio-correo` | sin @Roles (el servicio puede restringir) | AD:400 RE:400 DI:429 OP:429 DE:429 |
| `PATCH` | `/api/auth/:id/desactivar` | sin @Roles (el servicio puede restringir) | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/auth/:id/password` | sin @Roles (el servicio puede restringir) | AD:400 RE:400 DI:400 OP:400 DE:400 |
| `GET` | `/api/auth/:id` | sin @Roles (el servicio puede restringir) | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/auth/:id` | sin @Roles (el servicio puede restringir) | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/auth/disenadores` | ADMINISTRADOR, RECEPCIONISTA | AD:200 RE:200 DI:403 OP:403 DE:403 |
| `POST` | `/api/auth/invitaciones/:id/reenviar` | sin @Roles (el servicio puede restringir) | AD:404 RE:403 DI:429 OP:429 DE:429 |
| `POST` | `/api/auth/invitaciones/aceptar` | pública | sin token 400 |
| `POST` | `/api/auth/invitaciones` | sin @Roles (el servicio puede restringir) | AD:400 RE:400 DI:400 OP:400 DE:400 |
| `GET` | `/api/auth/me` | sin @Roles (el servicio puede restringir) | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/auth/recuperar-contrasena` | pública | sin token 400 |
| `POST` | `/api/auth/register` | sin @Roles (el servicio puede restringir) | AD:400 RE:400 DI:400 OP:400 DE:400 |
| `POST` | `/api/auth/restablecer-contrasena` | pública | sin token 400 |
| `POST` | `/api/auth/verificar-correo` | pública | sin token 400 |
| `GET` | `/api/auth` | sin @Roles (el servicio puede restringir) | AD:200 RE:403 DI:403 OP:403 DE:403 |
| `POST` | `/api/catalogos/atributos/:id/valores` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/catalogos/atributos/:id` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/atributos` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/catalogos/atributos` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/catalogos/tallas/:id` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/tallas` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/catalogos/tallas` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/tarifas/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/catalogos/tarifas/:id` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/tarifas/vigentes` | ADMINISTRADOR, RECEPCIONISTA | AD:200 RE:200 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/tarifas` | ADMINISTRADOR, RECEPCIONISTA | AD:200 RE:200 DI:403 OP:403 DE:403 |
| `POST` | `/api/catalogos/tarifas` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/catalogos/tipos-producto/:id` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/tipos-producto` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/catalogos/tipos-producto` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/catalogos/ubicaciones/:id` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `DELETE` | `/api/catalogos/ubicaciones/:ubicacionId/tipos-producto/:tipoProductoId` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `POST` | `/api/catalogos/ubicaciones/:ubicacionId/tipos-producto/:tipoProductoId` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/catalogos/ubicaciones` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/catalogos/ubicaciones` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/catalogos/valores-atributo/:id` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/clientes/:id/activar` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `POST` | `/api/clientes/:id/contactos/:contactoId/verificar-representacion` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/clientes/:id/contactos/:contactoId` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/clientes/:id/contactos` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/clientes/:id/desactivar` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `GET` | `/api/clientes/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/clientes/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/clientes` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/clientes` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `DELETE` | `/api/colores/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `PATCH` | `/api/colores/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `GET` | `/api/configuracion/empresa` | ADMINISTRADOR | AD:404 RE:403 DI:403 OP:403 DE:403 |
| `PUT` | `/api/configuracion/empresa` | ADMINISTRADOR | AD:400 RE:403 DI:403 OP:403 DE:403 |
| `POST` | `/api/confirmaciones/:id/anular` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/confirmaciones/:id/documento` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/confirmaciones/:id/emitir` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/confirmaciones/:id/firmar` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/confirmaciones/:id/pdf-firmado` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/confirmaciones/:id/pdf` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/confirmaciones/:id/rechazar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/confirmaciones/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/costos/:id/adelanto` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/costos/:id/confirmar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/costos/:id/items/:itemId/mantener` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/costos/:id/items/:itemId/quitar` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/costos/:id/items/:itemId` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/costos/:id/items` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/costos/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/disenos/:id/configuracion` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `PATCH` | `/api/disenos/:id/productos` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `POST` | `/api/disenos/:id/versiones` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `DELETE` | `/api/disenos/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/disenos/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/disenos/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `PATCH` | `/api/disenos/versiones/:id/aprobar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/disenos/versiones/:id/colores` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `GET` | `/api/disenos/versiones/:id/imagen` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/disenos/versiones/:id/imagen` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `PATCH` | `/api/disenos/versiones/:id/proponer` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `PATCH` | `/api/disenos/versiones/:id/rechazar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `DELETE` | `/api/disenos/versiones/colores/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `PATCH` | `/api/disenos/versiones/colores/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `DELETE` | `/api/excepciones-prenda/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/excepciones-prenda/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/excepciones-prenda` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/grupos/:grupoId/participantes` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/grupos/:grupoId/participantes` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/grupos/:grupoId/personalizaciones` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/grupos/:grupoId/prendas/carga-masiva` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `DELETE` | `/api/grupos/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/grupos/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/grupos/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `DELETE` | `/api/nestings/:id/partes/:parteId` | ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION | AD:404 RE:403 DI:404 OP:404 DE:403 |
| `POST` | `/api/nestings/:id/partes` | ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION | AD:400 RE:403 DI:400 OP:400 DE:403 |
| `GET` | `/api/nestings/:id/preview` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `GET` | `/api/nestings/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/nestings/:id` | ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION | AD:400 RE:403 DI:400 OP:400 DE:403 |
| `GET` | `/api/nestings` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/nestings` | ADMINISTRADOR, DISENO, OPERARIO_PRODUCCION | AD:400 RE:403 DI:400 OP:400 DE:403 |
| `PATCH` | `/api/notificaciones/:id/leida` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/notificaciones/leidas` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/notificaciones/preparaciones-disponibles/:pedidoId/tomar` | DISENO | AD:403 RE:403 DI:404 OP:403 DE:403 |
| `GET` | `/api/notificaciones/preparaciones-disponibles` | DISENO | AD:403 RE:403 DI:200 OP:403 DE:403 |
| `GET` | `/api/notificaciones` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `DELETE` | `/api/participantes/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/participantes/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/participantes/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:id/bloques/:tipo/cerrar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:id/bloques/:tipo/comparar` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:400 RE:400 DI:400 OP:400 DE:400 |
| `POST` | `/api/pedidos/:id/bloques/:tipo/reabrir` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:id/bloques/versiones-pendientes-acuse` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/pedidos/:id/bloques/versiones/:versionId/acusar` | ADMINISTRADOR, DISENO | AD:400 RE:403 DI:404 OP:403 DE:403 |
| `GET` | `/api/pedidos/:id/bloques` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/pedidos/:id/cancelar` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:id/entregar` | DESPACHO, RECEPCIONISTA, ADMINISTRADOR | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `PATCH` | `/api/pedidos/:id/estado` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:400 RE:400 DI:400 OP:400 DE:400 |
| `GET` | `/api/pedidos/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/pedidos/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/banderolas/:numero/referencia` | ADMINISTRADOR, RECEPCIONISTA, ADMINISTRADOR, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `PUT` | `/api/pedidos/:pedidoId/banderolas/:numero` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/banderolas` | ADMINISTRADOR, RECEPCIONISTA, ADMINISTRADOR, DISENO | AD:404 RE:404 DI:404 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/colores` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/pedidos/:pedidoId/colores` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/comercial` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `GET` | `/api/pedidos/:pedidoId/confirmaciones` | ADMINISTRADOR, RECEPCIONISTA | AD:200 RE:200 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/confirmaciones` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/costos/calcular` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/costos/vigente` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/costos` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/diagnostico-cierre-diseno` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `GET` | `/api/pedidos/:pedidoId/diagnostico-cierre-lista` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/disenos` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/pedidos/:pedidoId/disenos` | ADMINISTRADOR, RECEPCIONISTA, DISENO | AD:400 RE:400 DI:400 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/documentos-fuente/:id/descarga` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `GET` | `/api/pedidos/:pedidoId/documentos-fuente` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/pedidos/:pedidoId/documentos-fuente` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/pedidos/:pedidoId/enlace-cliente/revocar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/enlace-cliente` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/pedidos/:pedidoId/entrega/agencia` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `POST` | `/api/pedidos/:pedidoId/entrega/agencia` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `POST` | `/api/pedidos/:pedidoId/entrega/clave-entregada` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `PATCH` | `/api/pedidos/:pedidoId/entrega/guia` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:400 RE:400 DI:403 OP:403 DE:400 |
| `GET` | `/api/pedidos/:pedidoId/entrega/regalo` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `PUT` | `/api/pedidos/:pedidoId/entrega/regalo` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:400 RE:400 DI:403 OP:403 DE:400 |
| `GET` | `/api/pedidos/:pedidoId/entrega` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:404 RE:404 DI:403 OP:403 DE:404 |
| `PUT` | `/api/pedidos/:pedidoId/entrega` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/excepciones/resumen` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `GET` | `/api/pedidos/:pedidoId/grupos` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/pedidos/:pedidoId/grupos` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/pagos/:id/anular` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/pagos/:id/comprobante` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/pagos` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/pagos` | ADMINISTRADOR, RECEPCIONISTA, DESPACHO | AD:400 RE:400 DI:403 OP:403 DE:400 |
| `GET` | `/api/pedidos/:pedidoId/preparaciones` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/pedidos/:pedidoId/preparaciones` | ADMINISTRADOR, DISENO | AD:404 RE:403 DI:404 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/produccion/finalizar` | OPERARIO_PRODUCCION | AD:403 RE:403 DI:403 OP:404 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/produccion/iniciar` | OPERARIO_PRODUCCION | AD:403 RE:403 DI:403 OP:404 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/produccion` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `GET` | `/api/pedidos/:pedidoId/proformas` | ADMINISTRADOR, RECEPCIONISTA | AD:200 RE:200 DI:403 OP:403 DE:403 |
| `POST` | `/api/pedidos/:pedidoId/proformas` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/regalos` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PUT` | `/api/pedidos/:pedidoId/regalos` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos/:pedidoId/resumen-produccion` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `GET` | `/api/pedidos/:pedidoId/solicitudes-cambio` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/pedidos/:pedidoId/solicitudes-cambio` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/pedidos` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `POST` | `/api/pedidos` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `DELETE` | `/api/personalizaciones/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PATCH` | `/api/personalizaciones/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/personalizaciones` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/prendas/:id/valores-efectivos` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `DELETE` | `/api/prendas/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/prendas/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `PATCH` | `/api/prendas/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/prendas` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `POST` | `/api/preparaciones/:id/aprobar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `PUT` | `/api/preparaciones/:id/enlaces` | ADMINISTRADOR, DISENO | AD:404 RE:403 DI:404 OP:403 DE:403 |
| `POST` | `/api/preparaciones/:id/enviar-revision` | ADMINISTRADOR, DISENO | AD:404 RE:403 DI:404 OP:403 DE:403 |
| `POST` | `/api/preparaciones/:id/observar` | ADMINISTRADOR, RECEPCIONISTA | AD:400 RE:400 DI:403 OP:403 DE:403 |
| `GET` | `/api/preparaciones/:id/partes/:parteId/preview` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/preparaciones/:id/partes/:parteId/verificar` | ADMINISTRADOR, DISENO | AD:404 RE:403 DI:404 OP:403 DE:403 |
| `DELETE` | `/api/preparaciones/:id/partes/:parteId` | ADMINISTRADOR, DISENO | AD:404 RE:403 DI:404 OP:403 DE:403 |
| `PUT` | `/api/preparaciones/:id/partes/:parteId` | ADMINISTRADOR, DISENO | AD:400 RE:403 DI:400 OP:403 DE:403 |
| `POST` | `/api/preparaciones/:id/partes` | ADMINISTRADOR, DISENO | AD:400 RE:403 DI:400 OP:403 DE:403 |
| `GET` | `/api/preparaciones/:id/referencia` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `GET` | `/api/preparaciones/:id` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `POST` | `/api/proformas/:id/anular` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/proformas/:id/documento` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/proformas/:id/emitir` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/proformas/:id/enviar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/proformas/:id/firmar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/proformas/:id/pdf` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `POST` | `/api/proformas/:id/rechazar` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/proformas/:id` | ADMINISTRADOR, RECEPCIONISTA | AD:404 RE:404 DI:403 OP:403 DE:403 |
| `GET` | `/api/publico/lista/:token/catalogos/atributos` | pública | sin token 404 |
| `GET` | `/api/publico/lista/:token/catalogos/tallas` | pública | sin token 404 |
| `GET` | `/api/publico/lista/:token/catalogos/ubicaciones` | pública | sin token 404 |
| `POST` | `/api/publico/lista/:token/confirmar` | pública | sin token 404 |
| `GET` | `/api/publico/lista/:token/disenos/versiones/:versionId/imagen` | pública | sin token 404 |
| `GET` | `/api/publico/lista/:token/disenos` | pública | sin token 404 |
| `DELETE` | `/api/publico/lista/:token/excepciones/:id` | pública | sin token 404 |
| `PATCH` | `/api/publico/lista/:token/excepciones/:id` | pública | sin token 404 |
| `POST` | `/api/publico/lista/:token/excepciones` | pública | sin token 400 |
| `POST` | `/api/publico/lista/:token/grupos/:grupoId/participantes` | pública | sin token 400 |
| `DELETE` | `/api/publico/lista/:token/participantes/:id` | pública | sin token 404 |
| `PATCH` | `/api/publico/lista/:token/participantes/:id` | pública | sin token 400 |
| `DELETE` | `/api/publico/lista/:token/personalizaciones/:id` | pública | sin token 404 |
| `PATCH` | `/api/publico/lista/:token/personalizaciones/:id` | pública | sin token 404 |
| `POST` | `/api/publico/lista/:token/personalizaciones` | pública | sin token 400 |
| `DELETE` | `/api/publico/lista/:token/prendas/:id` | pública | sin token 404 |
| `PATCH` | `/api/publico/lista/:token/prendas/:id` | pública | sin token 404 |
| `POST` | `/api/publico/lista/:token/prendas` | pública | sin token 400 |
| `GET` | `/api/publico/lista/:token` | pública | sin token 404 |
| `GET` | `/api/registros-cambio` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
| `GET` | `/api/salud` | pública | sin token 200 |
| `POST` | `/api/solicitudes-cambio/:id/atender` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:404 RE:404 DI:404 OP:404 DE:404 |
| `GET` | `/api/tipos-producto` | ADMINISTRADOR, RECEPCIONISTA, DISENO, OPERARIO_PRODUCCION, DESPACHO | AD:200 RE:200 DI:200 OP:200 DE:200 |
