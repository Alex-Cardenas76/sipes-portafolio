# Prisma del MVP

`schema.prisma`, `01_constraints.sql` (índice de las siete partes de `constraints/`) y `migrations/` son la fuente vigente del modelo de datos. Cualquier cambio se hace aquí con una migración nueva (nunca se edita una aplicada). El diseño inicial v0.3 de octubre está congelado en `../../docs/archivo/Z_Nuevo_v0.3/`.

## Migraciones

El repositorio tiene 58 migraciones. La base de Supabase `vwcxibxfjfimpvgztbrv` es la de **producción** (D-64) y a 2026-12-03 tiene las 58 aplicadas y 0 fallidas (la `20261127000000_dni_opcional_cliente` se aplicó ese día). Las 16 primeras son:

1. `20261019000000_secure_supabase_defaults`: revoca las concesiones automáticas de Supabase.
2. `20261020000000_init_z_nuevo`: crea las 40 tablas.
3. `20261020000001_constraints_z_nuevo`: reglas SQL (CHECK, triggers, funciones). Copia histórica de `01_constraints.sql` al instalar.
4. `20261020000002_secure_supabase_api`: RLS y cierre de la Data API.
5. `20261020000003_fix_search_path_prepare_app_role`: crea `sipes_app` y fija un `search_path`.
6. `20261020000004_sipes_app_readonly`: lectura para `sipes_app`.
7. `20261021000000_bk1_escritura_identidad_clientes_catalogos_pedidos`: escritura de BK1 y funciones de estado.
8. `20261021000001_bk2_escritura_lista_diseno_enlace_documentos`: escritura de BK2.
9. `20261021000002_bk3_escritura_comercial_entrega_taller_solicitudes`: escritura de BK3.
10. `20261022000000_fix_pgcrypto_search_path`: `extensions` en el `search_path` de dos funciones.
11. `20261022000001_pago_anulacion`: anulación de pagos con contrapartida (R-I26).
12. `20261022000002_sin_borrado_usuarios_clientes`: `sipes_app` sin `DELETE` sobre `Usuario` y `Cliente`.
13. `20261023000000_tarifa_base_calculo`: enum `BaseTarifa` y columna `Tarifa.base` (R-I27), para el cálculo automático de proformas. **Aplicada en la base de pruebas el 2026-10-23.**
14. `20261026000000_campos_ficha_pedido_entrega_prenda`: campos de la ficha del pedido (`codigoLegado`, `nombreProyecto`, `deporte`, `vendedorExterno`, diseñadores, `numeroGuia`, `claveEntregadaEn`), `DatosEntrega.direccion` y `Prenda.observaciones` (R-A13, R-A14, R-E14).
15. `20261026000001_correo_opcional_snapshot_direccion`: el correo deja de ser obligatorio en el envío y el snapshot de Comercial incluye `direccion` (R-K01, R-K02).
16. `20261028000000_revocar_execute_public_validar_disenadores`: retira el `EXECUTE` de `PUBLIC` sobre la función de trigger `sipes_validar_disenadores_pedido()` (R-L08, R-L09). **Aplicada en la base de pruebas el 2026-10-28.**

Migraciones 17 a 58 (resumen; el detalle está en cada `migration.sql` y en `docs/ia/ESTADO_PROYECTO.md`):

- **Preparación y avisos (octubre-noviembre):** `20261031000000_preparacion_partes` y `..._permisos`, `20261101000000_limpieza_preparaciones_legado`, `20261102000000_aviso_preparacion_lista`, `20261102000002_acuses_diseno`, `20261102000003_aviso_preparacion_aprobada`, `20261102000004_entrega_aviso_produccion`, `20261102000005_entrega_independiente`.
- **Entrega y pagos:** `20261103000000_ubicacion_entrega`, `20261104000000_seguimiento_entrega`, `20261104000001_notificacion_recojo`, `20261104000003_responsable_pago_envio`, `20261105000000_pago_recojo_despacho`, `20261108000000_entrega_por_recepcion`.
- **Proforma y confirmación:** `20261105000000_proforma_documento`, `20261107000003_confirmacion_pedido`, `20261108000001_firma_nombre_dni`.
- **Reglas del pedido:** `20261106000000_reglas_pedido_minimos`, `20261106000001_manga_sin_componentes`, `20261107000000_corte_por_grupo`, `20261107000001_cantidad_contratada_solo_ventas`, `20261107000002_entrega_regalo`.
- **Acuerdo de pedido (2026-11-11):** `20261111000000` a `20261111000009` (costos, recálculo, documentos desde costos, adelanto y saldo, regalos acordados, reapertura desde diseño, banderolas de regalo).
- **Cuentas del personal:** `20261124000000_invitaciones`, `20261124000001_recuperacion_password`, `20261124000002_cambio_correo`.
- **Mejoras operativas (sprint):** `20261125000000_eliminar_color_pedido`, `20261125000001_eliminar_diseno_borrador`, `20261125000002_enlaces_preparacion`, `20261125000003_corte_por_prenda`, `20261127000000_dni_opcional_cliente`, `20261128000000_grupos_protegidos_por_lista`, `20261201000000_grupos_varios_productos`.

**No editar migraciones aplicadas**: crear una nueva. `constraints/` (incluida desde `01_constraints.sql`) refleja el resultado acumulado de las migraciones 3, 5, 7, 10, 11, 14, 15 y 16; los permisos al rol `sipes_app` solo viven en las migraciones.

## Rol de la aplicación

El backend se conecta como `sipes_app` (no propietario, sin `bypassrls`, con LOGIN), por el pooler de Supabase. Las migraciones se aplican con el usuario dueño de la base (`prisma migrate deploy`), nunca con `sipes_app`. Contrato del rol: `docs/ia/ROL_BD_APLICACION.md`. La base debe usar zona horaria UTC.

## Datos iniciales

No hay seed en la base. Los catálogos y las tarifas se cargan por la API con `npm run catalogos:cargar` (archivo `datos/catalogo-sublitex.json`; ver `docs/ia/PENDIENTES_CATALOGO_Y_PRECIOS.md`). Los usuarios de cada rol los crea el administrador.
