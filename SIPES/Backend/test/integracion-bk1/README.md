# Prueba de integración de BK1

`integracion-bk1.ts` ejecuta los servicios reales de `auth`, `clientes`, `catalogos`, `pedidos` y `bloques` contra PostgreSQL con el rol no propietario `sipes_app`. Comprueba además que ese rol no puede saltarse el candado: `UPDATE` directo de `Pedido.estado` y de `BloquePedido`, escritura en `VersionBloque` y `AcuseVersionBloque`, actor sin rol, contacto de otro cliente, cierre concurrente.

**Solo para una base desechable.** Crea usuarios, clientes, pedidos y catálogos. Nunca apuntarla a Supabase ni a una base con datos.

## Preparación

1. Crear una base vacía en un PostgreSQL local o de contenedor, con la extensión `pgcrypto` y los roles `anon`, `authenticated` y `service_role` (los exigen las migraciones de seguridad).
2. Aplicar en orden todas las migraciones de `Backend/prisma/migrations/` con `psql -v ON_ERROR_STOP=1 -f`.
3. Dar acceso al rol de la aplicación solo en esa base de prueba: `ALTER ROLE sipes_app LOGIN PASSWORD '<clave de prueba>'`.

## Ejecución (desde `Backend/`)

```bash
SIPES_TEST_URL_DUENO=postgresql://postgres@localhost:5432/sipes_test \
SIPES_TEST_URL_APP=postgresql://sipes_app:<clave>@localhost:5432/sipes_test \
NODE_PATH="$PWD/node_modules" npx ts-node --transpile-only -P tsconfig.json test/integracion-bk1/integracion-bk1.ts
```

`SIPES_TEST_URL_DUENO` se usa solo para sembrar datos de Diseño y Lista, que pertenecen a BK2, y para leer resultados. Cada ejecución necesita una base nueva porque los códigos de pedido y los documentos se repiten.

El proceso termina con código 0 si todas las pruebas pasan.

## Flujo conjunto BK1 y BK2

`flujo-completo.ts` levanta los módulos de BK1, Lista y Diseño con las mismas tuberías de `main.ts` (validación, filtro de excepciones e interceptor global), sustituye el almacenamiento de Supabase por uno simulado y recorre por HTTP el flujo completo con el rol no propietario: Diseño, Lista, documento fuente, cierre de Diseño y de Lista (por Recepción y por el enlace del cliente), tokens vencidos, revocados y de otro pedido, escrituras posteriores al cierre, reapertura, comparación de versiones, escrituras simultáneas contra un cierre y bloqueo de SQL directo. Usa las mismas variables de entorno que `integracion-bk1.ts`.

**Requisito de la base:** zona horaria UTC (`ALTER DATABASE <base> SET timezone TO 'UTC'` antes de aplicar las migraciones), como en Supabase. Con otra zona el cierre de Lista falla.

## Matriz de roles

`matriz-roles.ts` descubre todas las rutas de los controladores y llama a cada una sin token, con un JWT inválido, con el JWT de un usuario que no existe y con el de cada uno de los cinco roles. Falla si una ruta protegida deja pasar a quien no debe, si un rol sin permiso no recibe 403, si un rol permitido recibe 401 o si algo responde 5xx. Con `SIPES_MATRIZ_SALIDA=<carpeta>` escribe `MATRIZ_ROLES.md` (el de `docs/ia/` se genera con `SIPES_MATRIZ_SALIDA=../docs/ia`). Usa las mismas variables que `integracion-bk1.ts`.

## Contrato completo (BK1, BK2 y BK3)

`flujo-completo.ts` graba cada llamada y el OpenAPI cuando se define `SIPES_FLUJO_CONTRATO_SALIDA`; `verificar-contrato.ts` con esa misma variable compara las llamadas exitosas contra el OpenAPI. Debe ejecutarse sobre el código compilado (`npm run build` y `SIPES_RAIZ_CODIGO=dist`), porque el plugin de Swagger que documenta los campos de los DTO solo actúa al compilar. `ejecutar-integracion.sh` ya lo hace.

## Contrato de API

`contrato-http.ts` y `verificar-contrato.ts` comprueban el contrato de BK1 (autenticación, clientes, catálogos, pedidos y bloques). El contrato que se entrega al frontend es `docs/ia/contrato-api-completo/openapi.json`, que genera `flujo-completo.ts`.

| Script | Qué hace | Necesita base |
| --- | --- | --- |
| `contrato-http.ts` | Levanta los módulos de BK1 con las mismas tuberías de `main.ts`, ejecuta llamadas HTTP reales con JWT de cada rol (éxitos y errores) y guarda `ejemplos.json` y `openapi-bk1.json` en la carpeta de `SIPES_CONTRATO_SALIDA` (por defecto, la carpeta temporal del sistema) | Sí, vacía y con las migraciones aplicadas |
| `verificar-contrato.ts` | Compara cada solicitud y respuesta real con el OpenAPI: campos obligatorios, campos no documentados, tipos, `null` y enumeraciones. Falla con código 1 si hay diferencias | No |

Orden: preparar una base nueva, ejecutar `contrato-http.ts` y luego `verificar-contrato.ts` con el mismo comando de `ts-node` de arriba y la misma `SIPES_CONTRATO_SALIDA`. `contrato-http.ts` necesita las dos variables y una base distinta en cada ejecución. `ejecutar-integracion.sh` encadena todo.

Además, `src/modules/1-nucleo-comercial/contrato-respuestas.spec.ts` (Jest, sin base) falla si un mapeador devuelve campos que el contrato no documenta o deja de devolver alguno, o si una respuesta incluye campos internos.

## Ejecución en CI

`.github/workflows/ci.yml` prepara roles de Supabase (`postgres`, `anon`, `authenticated`, `service_role`), `pgcrypto` y zona horaria UTC con `preparar-roles.sql`, aplica las migraciones con `prisma migrate deploy` y ejecuta `ejecutar-integracion.sh`. Ese script copia la base migrada como plantilla antes de cada script (`integracion-bk1`, `flujo-completo`, `contrato-http`, `verificar-contrato`), asigna LOGIN a `sipes_app` y conecta la aplicación con ese rol. Variables: `PGADMIN_URL`, `PGPLANTILLA`, `PGUSUARIO_DUENO`, `PGCLAVE_DUENO` y, si no es `localhost:5432`, `PGHOST_PRUEBA` y `PGPORT_PRUEBA`.

`flujo-completo.ts` (antes `flujo-bk1-bk2.ts`) levanta la aplicación, prepara los datos base y llama a los módulos de pruebas por sección: `pruebas-diseno-lista.ts`, `pruebas-cierres-auditoria.ts`, `pruebas-comercial.ts`, `pruebas-produccion-entrega.ts`, `pruebas-reglas-pedido.ts`, `pruebas-preparacion-partes.ts` y `pruebas-entrega-notificaciones.ts`. Las funciones comunes (`prueba`, `exito`, `rechazado`, `archivo`, el contrato HTTP) están en `infraestructura-flujo.ts`. Cubre BK1, BK2 y BK3 de punta a punta: 99 comprobaciones que incluyen auditoría, casos límite de Lista, Comercial, entrega, preparación, nesting, Producción, cierre automático de Comercial y entrega. Sustituye los almacenes de Supabase por objetos simulados; el PDF de la proforma sí se genera de verdad y se comprueba su cabecera.
