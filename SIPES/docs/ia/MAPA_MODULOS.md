# Mapa funcional de módulos

Objetivo: ubicar **responsabilidad, datos y código**. Este mapa describe el destino `Z_Nuevo`; las rutas `Backend/src/...` son contrapartes del sistema anterior, no prueba de que ya implementen el nuevo comportamiento. En la tabla, `.../` abrevia `Backend/src/modules/1-nucleo-comercial/`. Para campos/endpoints exactos, abrir el esquema o el controller correspondiente.

| Módulo o flujo objetivo | Funciones de negocio | Tablas que gobierna en el diseño | Contraparte actual / estado |
| --- | --- | --- | --- |
| Autenticación y personal | Login, usuarios internos y cinco roles del MVP; validar actor de cada operación | `Usuario` | `Backend/src/modules/1-nucleo-comercial/auth/`; requiere adaptación de roles |
| Clientes | Registrar persona/entidad, contactos, principal, documentos y representación declarada/verificada | `Cliente`, `ClienteContacto` | `.../clientes/`; implementación previa, objetivo de `clientes.md` pendiente |
| Pedidos | Crear pedido, elegir cliente/contacto y responsable, estados, cancelación y entrega final | `Pedido` | `.../pedidos/`; estados y relaciones deben reescribirse |
| Bloques y snapshots | Cerrar/reabrir Diseño y Lista, cierre automático Comercial, versiones y acuses | `BloquePedido`, `VersionBloque`, `AcuseVersionBloque` | `.../bloques/`; reescritura y rol BD seguro pendientes |
| Catálogos | Productos/componentes, tallas, atributos/valores, ubicaciones compatibles y tarifas | `TipoProducto`, `TallaCatalogo`, `Atributo`, `ValorAtributo`, `UbicacionPersonalizacion`, `UbicacionTipoProducto`, `Tarifa` | `.../catalogos/` y parte de `.../comercial/`; adaptar |
| Grupos y Lista | Producto fijo de cada grupo, participantes, prendas, cantidad, numeración, excepciones y personalizaciones | `Grupo`, `Participante`, `Prenda`, `ExcepcionPrenda`, `Personalizacion` | `.../grupos/` y `Backend/src/modules/2-operacion-prendas/`; reescritura parcial |
| Enlace y documentos del cliente | Un token compartido por pedido, ficha de todos los grupos, archivo fuente recibido | `EnlaceClientePedido`, `DocumentoFuentePedido` | `.../grupos/grupo-enlace.*` y `evidencia.*`; reemplazar |
| Diseño | Identidad del mockup, versiones, aprobación, compatibilidad de productos, configuración y paleta histórica | `Diseno`, `DisenoVersion`, `DisenoTipoProducto`, `ConfiguracionDiseno`, `ValorConfiguracionDiseno`, `ColorPedido`, `DisenoVersionColor` | `Backend/src/modules/3-diseno/diseno/`; reescritura mayor |
| Comercial y entrega | Proforma itemizada, pagos, saldo calculado, modalidades de entrega | `Proforma`, `ProformaItem`, `Pago`, `DatosEntrega` | `.../comercial/`; reemplaza `Confirmacion`/`DatosEnvio` |
| Preparación y producción | Detalle por diseño/tela, revisión de preparación, iniciar/finalizar producción | `PreparacionProduccion`, `PreparacionProduccionDetalle`, `ControlProduccion` | Módulo objetivo nuevo; no inferir que `nesting` lo implementa |
| Nesting | Agrupar partes por tela y preparación aprobada, ancho/largo y preview liviano | `Nesting`, `NestingParte` | `Backend/src/modules/4-taller-produccion/nesting/`; adaptar, sin TIF/CDR |
| Avisos y trazabilidad | Notificaciones internas, cambios append-only y solicitudes humanas | `Notificacion`, `RegistroCambio`, `SolicitudCambio` | `Backend/src/modules/5-auditoria/auditoria/` y bitácora anterior; adaptar/crear |

Las tablas «gobernadas» indican el dueño funcional. Un flujo puede **leer** tablas de otro: por ejemplo, Proforma lee los últimos snapshots de Diseño/Lista; Nesting lee una preparación aprobada; Pedido lee Cliente y su contacto. No escribir directamente una tabla histórica o cerrada solo porque un servicio tiene acceso Prisma.

## Qué aporta cada archivo del paquete de diseño

| Archivo | Función; abrirlo para... |
| --- | --- |
| `Backend/prisma/schema.prisma` | Campos, tipos, nulabilidad, enums, relaciones e índices expresables en Prisma |
| `Backend/prisma/01_constraints.sql` y `Backend/prisma/constraints/` (siete partes, ninguna de más de mil líneas) | CHECK, índices parciales, funciones, triggers, cierre atómico y restricciones no expresables en Prisma |
| `Z_Nuevo/catalogo_reglas_v0.3.md` | Regla funcional numerada y alcance del MVP |
| `Z_Nuevo/formato_snapshots.md` | Contrato del JSON histórico de Diseño, Lista y Comercial |
| `docs/archivo/Z_Nuevo_v0.3/E_R.md` | Vista Mermaid de todos los campos escalares y relaciones |
| `docs/archivo/Z_Nuevo_v0.3/tests/*.spec.cjs` | Pruebas contractuales; no prueban el PostgreSQL real |
| `docs/archivo/Z_Nuevo_v0.3/tests/integracion_postgresql.sql` | Escenario de integración que debe ejecutarse en una BD temporal |

## Al implementar un flujo

Leer su bloque de reglas en el catálogo, sus modelos en Prisma, sus funciones/triggers en SQL y los consumidores indicados arriba. Definir contrato API y errores de frontend. Implementar y probar la ruta completa antes de marcarla «hecha» en `ESTADO_PROYECTO.md`.
