# Mapa de datos y restricciones del modelo objetivo

Fuente vigente de campos, tipos y FKs: `../../Backend/prisma/schema.prisma` (el diseño inicial v0.3 archivado en `../archivo/Z_Nuevo_v0.3/` no incluye los cambios posteriores, como las partes de preparación, `ConfiguracionEmpresa` o la tela del pedido). Diagrama entidad-relación del diseño inicial (40 modelos, desactualizado respecto al esquema vigente): `../archivo/Z_Nuevo_v0.3/E_R.md`. Fuente SQL vigente: `../../Backend/prisma/01_constraints.sql`. **Nada de esta carpeta se ha aplicado por crear este mapa.**

## Tablas por área

| Área | Modelos del esquema objetivo | Relación central |
| --- | --- | --- |
| Identidad y pedido (4) | `Usuario`, `Cliente`, `ClienteContacto`, `Pedido` | Pedido pertenece a Cliente y puede señalar a un contacto **del mismo cliente** por FK compuesta. |
| Catálogos (7) | `TipoProducto`, `TallaCatalogo`, `Atributo`, `ValorAtributo`, `UbicacionPersonalizacion`, `UbicacionTipoProducto`, `Tarifa` | Producto define componentes/tallas; atributo admite valores; ubicación se habilita por producto. |
| Bloques (3) | `BloquePedido`, `VersionBloque`, `AcuseVersionBloque` | Pedido tiene bloques; cada cierre produce una versión histórica; las áreas acusan recibo por versión. |
| Lista (5) | `Grupo`, `Participante`, `Prenda`, `ExcepcionPrenda`, `Personalizacion` | Grupo fija producto; participante posee prendas; excepciones/personalizaciones pertenecen a la prenda. |
| Diseño (7) | `Diseno`, `ConfiguracionDiseno`, `ValorConfiguracionDiseno`, `DisenoVersion`, `DisenoTipoProducto`, `ColorPedido`, `DisenoVersionColor` | Prenda elige diseño; diseño tiene configuración actual y compatibilidad; cada versión conserva paleta propia. |
| Comercial (7) | `Proforma`, `ProformaItem`, `Pago`, `DatosEntrega`, `EntregaRegalo`, `ConfiguracionEmpresa`, `ContadorGlobal` | Proforma usa cierres vigentes; ítems forman subtotal; pagos pertenecen al pedido/proforma firmada. `ConfiguracionEmpresa` (fila única) guarda los datos del emisor que congela cada proforma y `ContadorGlobal` el correlativo de cotización. `Proforma` guarda dos tipos de documento (`tipo`): la `CONFIRMACION`, que firma el cliente (`canalFirma`, `firmadoPorNombre`, `firmadoPorTelefono`, `adelantoExigido`), y la `PROFORMA` opcional, que nunca llega a `FIRMADA`; hay una activa por pedido y tipo. `EntregaRegalo` (una fila por pedido que pide regalo) registra qué salió del regalo; sin ella un pedido con `pideRegalo` no pasa a ENTREGADO (`sipes_validar_entrega_operativa`, `sipes_validar_entrega_regalo`). |
| Acceso/documentos (2) | `EnlaceClientePedido`, `DocumentoFuentePedido` | Un pedido puede tener como máximo un enlace no revocado y conservar documentos fuente. |
| Taller (6) | `PreparacionProduccion`, `PreparacionParte`, `PreparacionProduccionDetalle`, `ControlProduccion`, `Nesting`, `NestingParte` | Una aprobación por pedido; la preparación vigente se hace por partes TIF (tela o RIB) y cada parte de nesting referencia su parte; `PreparacionProduccionDetalle` es el formato antiguo (`LEGADO`). |
| Transversales (3) | `Notificacion`, `RegistroCambio`, `SolicitudCambio` | Avisos internos, historial técnico y solicitudes humanas son conceptos distintos. |

Total: **44 modelos**. No duplicar aquí la lista de columnas: leer `Backend/prisma/schema.prisma`. El diagrama `E_R.md` archivado es del diseño inicial de 40 modelos.

## Funciones y triggers SQL: dónde buscar

| Área | Funciones principales en `01_constraints.sql` | Protección / tablas |
| --- | --- | --- |
| Clientes | `sipes_exigir_contacto_principal_cliente` | Índice `cliente_contacto_principal_unico`; triggers diferidos en `Cliente` y `ClienteContacto`; CHECK de documento/representación. |
| Grupo y prenda | `sipes_preparar_prenda_desde_grupo`, `sipes_grupo_tipo_inmutable_y_sync_politica`, `sipes_validar_diseno_prenda`, `sipes_validar_excepcion_prenda`, `sipes_validar_ubicacion_personalizacion` | Herencia de producto, diseño compatible, excepción válida; índice de número único normalizado. |
| Diseño | `sipes_validar_version_aprobada_diseno`, `sipes_validar_color_version`, `sipes_proteger_version_visual`, `sipes_proteger_color_version_congelada`, `sipes_copiar_paleta_version_anterior` | Versiones visuales y colores históricos de `DisenoVersion`/`DisenoVersionColor`. |
| Bloques/snapshots | `sipes_bloque_cerrado`, `sipes_es_version_vigente_bloque`, `sipes_pedido_bloquea_edicion`, `sipes_validar_rol`, `sipes_proteger_datos_bloque`, `sipes_validar_cierre_bloque`, `sipes_revocar_enlace_al_cerrar_lista`, `sipes_cerrar_bloque`, `sipes_reabrir_bloque` | Candado de Diseño/Lista en 12 tablas; cierre y snapshot atómicos, reapertura y enlace. |
| Comercial | `sipes_proteger_comercial_cerrado`, `sipes_validar_proforma`, `sipes_proteger_items_proforma`, `sipes_validar_pago`, `sipes_pago_append_only`, `sipes_validar_ciclo_proforma`, `sipes_intentar_cierre_comercial`, `sipes_disparar_cierre_comercial` | Proforma/ítems/pagos/entrega; cierre automático cuando se cumplen las condiciones. |
| Estado del pedido | `sipes_validar_transicion_pedido`, `sipes_cancelar_pedido` | Orden de estados, roles y condiciones de cancelación/entrega. |
| Taller | `sipes_validar_preparacion_produccion`, `sipes_validar_preparacion_detalle`, `sipes_validar_control_produccion`, `sipes_validar_nesting_parte` | Preparación aprobada, tela por diseño, inicio/fin y partes compatibles. |
| Historia/auditoría | `sipes_rechazar_mutacion_historica`, `sipes_proteger_solicitud_cambio` | Append-only de snapshots, documentos, acuses y auditoría; solicitud atendida inmutable. |

La lista anterior agrupa funciones para encontrarlas; **no equivale a prueba de que estén desplegadas**. Para los nombres exactos de cada trigger e índice, buscar `CREATE TRIGGER`, `CREATE CONSTRAINT TRIGGER` y `CREATE UNIQUE INDEX` en `Backend/prisma/constraints/` (`01_constraints.sql` es solo el índice que las incluye).

## Invariantes que atraviesan módulos

- `Cliente` y primer `ClienteContacto` se crean en una transacción. El índice impide dos principales; el trigger diferido exige uno al confirmar. `Pedido(contactoClienteId, clienteId)` referencia `ClienteContacto(id, clienteId)`.
- `Grupo.corteValorId` es obligatorio (FK a un valor del atributo `CORTE`, D-46); `sipes_validar_excepcion_prenda` compara las excepciones de `CORTE` contra ese valor y las demás contra la configuración del diseño. `Grupo.tipoProductoId` no cambia; `Prenda` hereda producto. `Prenda.disenoId` debe pertenecer al pedido y admitir ese producto/tipo jugador.
- Diseño y Lista cerrados no se editan sin reapertura; la versión histórica es completa e inmutable. Proforma y preparación consumen los **últimos** cierres vigentes.
- Configuración técnica actual pertenece a `Diseno`, no a `Grupo` ni a `DisenoVersion` (salvo el corte, que es del grupo). HEX/CMYK de la versión se congelan en `DisenoVersionColor`.
- Comercial no se cierra solo con el adelanto; se cierra automáticamente con saldo cero y requisitos de entrega, únicamente en la etapa permitida.
- El SQL de diseño conserva los `GRANT` operativos comentados; la sexta migración aplicada concede solo `SELECT` y políticas RLS de lectura a `sipes_app`. Antes de usar pedidos reales faltan permisos mutantes por flujo, LOGIN técnico no propietario y verificación del actor autenticado por NestJS. No dar escrituras directas que permitan saltar cierres.
