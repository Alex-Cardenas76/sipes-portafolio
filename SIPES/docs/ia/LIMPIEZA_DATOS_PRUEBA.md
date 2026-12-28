# Limpieza de datos de prueba (estado vigente, 2026-12-03)

**Regla:** `vwcxibxfjfimpvgztbrv` es la base de **producción** con datos reales (D-64). `Backend/scripts/limpiar-pedidos-prueba.sql` **no se ejecuta** sobre ella: hace `TRUNCATE` de todos los pedidos y de lo que cuelga de ellos. Cualquier limpieza se hace solo con orden expresa del usuario y siguiendo el procedimiento de abajo.

## Qué pasó antes

El 2026-11-11, por orden del usuario y con los valores por defecto, se ejecutó la limpieza sobre esta misma base cuando todavía se usaba como base de pruebas. Se borraron los 24 pedidos de entonces y todo lo que colgaba de ellos (proformas, pagos, prendas, versiones, registros de cambio, notificaciones y enlaces) y se conservaron usuarios, clientes, contactos, catálogos, tarifas y datos de la empresa. Quedó pendiente vaciar a mano los archivos de Storage.

Desde entonces la base recibió datos nuevos que ya no se consideran de prueba.

## Qué hay hoy (lectura de solo consulta del 2026-12-03)

| Dato | Cantidad |
| --- | --- |
| Pedidos | 7 (3 `ENTREGADO`, 1 `EN_DISENO`, 1 `EN_REVISION`, 1 `EN_RECOLECCION`, 1 `CANCELADO`) |
| Clientes | 12 |
| Usuarios | 49 (30 activos) |
| Usuarios activos con correo `test-`, `prueba-` o `qa-` | 8 |
| Registros de cambio | 506 |
| Productos activos / tarifas activas | 7 / 40 |
| Buckets de Storage | `sipes-mockups`, `sipes-fuentes`, `sipes-proformas`, `sipes-taller` (privados) y `sublitex-archivos` (**público**) |

No se sabe cuáles de los 7 pedidos o de los 12 clientes son de prueba y cuáles son reales: eso lo decide el negocio.

## Por qué un `DELETE` normal no funciona

1. `Pago`, `RegistroCambio` y `VersionBloque` tienen disparadores de solo-anexar que rechazan `DELETE` y `UPDATE`.
2. `Pago`, `Proforma`, `RegistroCambio`, `PreparacionProduccion`, `ControlProduccion`, `SolicitudCambio`, `NestingParte` y `DocumentoFuentePedido` tienen clave foránea a `Pedido` con `ON DELETE RESTRICT`.
3. Los disparadores de «Comercial cerrado» impiden modificar proformas, ítems y pagos de pedidos cerrados.
4. Usuarios y clientes no se borran, se desactivan (D-20).

`TRUNCATE ... CASCADE` esquiva los disparadores de fila, y justamente por eso es peligroso: no distingue datos de prueba de datos reales.

## Candidatos a limpiar (decisión pendiente del usuario)

- **Usuarios de prueba activos (8):** se desactivan, no se borran, y conviene hacerlo desde la aplicación (Administración). Tienen claves de prueba, así que es el riesgo de seguridad más concreto.
- **Bucket público `sublitex-archivos`:** parece del sistema anterior. Revisar su contenido y decidir si se retira; la documentación del proyecto solo contempla buckets privados.
- **Pedidos y clientes de prueba, si los hay:** identificar primero con el negocio; sus pagos y registros de cambio no se pueden borrar. La salida habitual es cancelar o desactivar, no eliminar.
- **Productos y tarifas de más:** el catálogo de Sublitex tiene 6 productos y 21 tarifas base más los recargos de D-33; hoy hay 7 productos y 40 tarifas activos. Comparar con `PENDIENTES_CATALOGO_Y_PRECIOS.md` antes de desactivar nada.

## Procedimiento para cualquier limpieza futura

1. **Identificar** los registros con consultas de solo lectura y listarlos con sus dependencias (qué cuelga de ellos).
2. **Decidir** con el usuario y el negocio qué se conserva, qué se desactiva y qué se elimina. Anotar la decisión en `DECISIONES.md`.
3. **Copia de seguridad** verificada antes de tocar nada.
4. **SQL pegado por el usuario** (o aplicado por orden expresa), dentro de una transacción, con conteos antes y después y `RAISE EXCEPTION` si algo que debía conservarse cambia.
5. **Storage:** los archivos no se borran con SQL; se eliminan a mano desde el panel o la API de Storage, solo los que correspondan a los registros eliminados.
6. **Verificar** y registrar el resultado en `ESTADO_PROYECTO.md`.

Nunca `TRUNCATE` sobre producción. Si el objetivo es solo ocultar datos de listas, desactivar es suficiente y reversible.
