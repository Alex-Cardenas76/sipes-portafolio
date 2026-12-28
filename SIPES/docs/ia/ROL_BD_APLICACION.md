# Acceso de la aplicación a PostgreSQL

Estado al 2026-10-28 (verificado en `vwcxibxfjfimpvgztbrv` por consulta directa): `sipes_app` es un rol **con LOGIN**, no propietario, no superusuario, sin `BYPASSRLS`, sin vencimiento y con límite de 20 conexiones. Es el rol que usa la API (`DATABASE_URL` con el usuario `sipes_app.<ref>` y el pooler de Supabase). Las 16 migraciones están aplicadas, hasta `20261028000000_revocar_execute_public_validar_disenadores`.

Privilegios sobre las 40 tablas de `public` (consulta a `information_schema.role_table_grants`):

| Operación | Tablas |
| --- | --- |
| SELECT | 40 |
| INSERT | 38 |
| UPDATE | 31 |
| DELETE | 12 |

- **Sin INSERT**: `BloquePedido` y `VersionBloque`. Solo se escriben mediante las funciones de dominio; no tienen UPDATE ni DELETE.
- **`Pedido`**: INSERT sí; sin UPDATE ni DELETE. El estado cambia con `sipes_avanzar_estado_pedido`, `sipes_cancelar_pedido` y `sipes_intentar_cierre_comercial`.
- **Solo INSERT** (sin UPDATE ni DELETE): `Pago`, `RegistroCambio`, `AcuseVersionBloque`, `DocumentoFuentePedido`, `Pedido`. Ninguna tabla tiene `TRUNCATE`.
- **`Usuario` y `Cliente`**: sin DELETE (migración `20261022000002_sin_borrado_usuarios_clientes`); se desactivan.
- **Con DELETE** (tablas de trabajo): `DisenoTipoProducto`, `DisenoVersionColor`, `ExcepcionPrenda`, `Grupo`, `NestingParte`, `Participante`, `Personalizacion`, `Prenda`, `PreparacionProduccionDetalle`, `Proforma`, `ProformaItem`, `UbicacionTipoProducto`.
- **Funciones**: `sipes_app` puede ejecutar 9 funciones `sipes_*`. Las de dominio son SECURITY DEFINER (`sipes_cerrar_bloque`, `sipes_reabrir_bloque`, `sipes_avanzar_estado_pedido`, `sipes_cancelar_pedido`, `sipes_intentar_cierre_comercial`); el resto son auxiliares de consulta o validación (`sipes_bloque_cerrado`, `sipes_es_version_vigente_bloque`, `sipes_pedido_bloquea_edicion`, `sipes_validar_rol`). Ninguna es ejecutable por `PUBLIC`: la migración 16 retiró el `EXECUTE` que tenía `sipes_validar_disenadores_pedido`. Las funciones de trigger no son ejecutables por `sipes_app` y sus triggers siguen disparando (verificado como `sipes_app`).
- **RLS**: 41 tablas con RLS activado; `sipes_app` tiene 124 políticas, que le permiten las filas **solo a este rol interno** y no representan permisos por usuario final. `anon` y `authenticated` no tienen ningún privilegio sobre `public`. El asesor de Supabase solo informa RLS sin política en `_prisma_migrations`, que debe permanecer inaccesible para la aplicación.

Los permisos de escritura se concedieron por módulo con las migraciones de BK1, BK2 y BK3 (`20261021000000`, `20261021000001`, `20261021000002`). No hay un `GRANT` general.

**No usar `postgres` ni su URL como conexión de la API.** Ese usuario posee las tablas, tiene `BYPASSRLS` y salta las protecciones previstas para un rol no propietario; algo que funcione con `postgres` puede fallar con `sipes_app`. La URL de propietario (`MIGRATE_DATABASE_URL`) queda solo para migraciones administradas y debe usarse únicamente al correrlas. Las claves van en el `.env` local o en el secreto del servidor, nunca en una migración ni en Git; no se pegan en chats. Se recomienda una clave de letras y números para no tener que codificar caracteres en la URL.

**Pruebas locales con otro rol (solo base de pruebas).** Si `sipes_app` falla por credenciales, se puede crear un LOGIN técnico que herede sus permisos (`create role sipes_api with login password '<clave>' in role sipes_app;`) y usarlo en `DATABASE_URL`. Hay que repetir cada prueba con un rol no propietario antes de darla por buena. Desde el MCP de Supabase se ejecuta como `postgres`: no puede hacer `SET ROLE sipes_app`, así que los permisos se comprueban con `has_table_privilege` y las pruebas funcionales requieren conectar el backend como `sipes_app`.

## JWT propio y frontera de confianza confirmados

El usuario confirmó que el backend nuevo mantendrá el JWT propio de NestJS; no se usará Supabase Auth como proveedor de identidad del MVP. `Usuario.id` es texto/CUID. Las funciones de cierre, reapertura y cancelación reciben `p_usuario_id` o `p_enlace_id`. Hoy la base valida que esos IDs correspondan a registros válidos, **no** que pertenezcan al usuario autenticado de la conexión. Una GUC de sesión como `sipes.cierre_bloque_autorizado` tampoco prueba identidad: cualquier conexión con permiso suficiente podría establecerla.

Decisión del MVP: NestJS será la frontera de autenticación. Su guard verificará firma y caducidad del JWT; consultará `Usuario` para rechazar cuentas inactivas y tomar el rol vigente de la base. Los servicios tomarán el actor de `req.user.id`, nunca de un DTO, URL, formulario o cabecera controlada por el cliente. En el enlace compartido, el backend verificará el token/hash y derivará de la fila validada el `enlaceId`. Las consultas serán parametrizadas. La base aplicará permisos mínimos y reglas de negocio, pero no verificará la firma del JWT por sí misma. Esta decisión confía en el backend: un bug de autorización o una inyección SQL pueden suplantar un actor dentro de los permisos del rol técnico.

No está prevista una segunda verificación criptográfica en PostgreSQL para el MVP. **No presentar `SET LOCAL sipes.usuario_id`, una GUC ni `p_usuario_id` como prueba criptográfica**, porque la misma conexión puede escribir esos valores.

## Contrato de identidad: estado

El contrato de identidad descrito arriba está implementado y probado:

1. El guard JWT recarga `Usuario.rol` y `Usuario.activo` en cada petición; los servicios toman el actor de la sesión o del enlace validado, nunca del cuerpo de la petición.
2. El LOGIN técnico es `sipes_app`; su secreto vive fuera del repositorio. La URL de propietario queda separada, solo para migraciones.
3. Los permisos de escritura son por tabla y operación (ver el cuadro de arriba). `BloquePedido`, `VersionBloque` y `Pedido` no admiten escritura directa; el cierre, la reapertura, el cambio de estado y la cancelación pasan por las funciones SECURITY DEFINER.
4. Hay pruebas con el LOGIN no propietario: `Backend/test/integracion-bk1/flujo-completo.ts` (operación autorizada, ID ajeno rechazado, SQL directo sobre bloques rechazado, escritura tras el snapshot rechazada y escrituras concurrentes serializadas) y la matriz de roles (`MATRIZ_ROLES.md`).

Sigue vigente la advertencia: la base **no** verifica la firma del JWT. Un bug de autorización o una inyección SQL en el backend podría suplantar a un actor dentro de los permisos de `sipes_app`.

### Pendientes de este documento
- Resetear la clave del propietario `postgres` y actualizar `MIGRATE_DATABASE_URL` (el 2026-10-28 la clave que se probó para `postgres` no funcionó).
- Las pruebas de triggers con `sipes_app` solo se pueden hacer conectando el backend; el MCP no puede suplantar el rol.
