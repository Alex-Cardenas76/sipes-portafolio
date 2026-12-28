# Plan de producción

Estado al **2026-12-03**. Este plan sustituye al de octubre, que suponía una base de pruebas y una «base oficial» futura que se restablecía antes de abrir. Esa premisa cambió: `vwcxibxfjfimpvgztbrv` es **la** base de producción, con datos reales (D-64).

## Punto de partida verificado (2026-12-03)

- **Base de producción:** 58 migraciones aplicadas y 0 fallidas (las mismas 58 del repositorio). 7 pedidos, 12 clientes, 49 usuarios (30 activos, 28 de ellos sin correo verificado), 506 registros de cambio. Catálogo cargado (7 productos y 40 tarifas activos). `sipes_app` tiene LOGIN. Existe el usuario `sistema@sublitex.com` y 1 configuración de empresa.
- **Storage:** buckets privados `sipes-mockups`, `sipes-fuentes`, `sipes-proformas` y `sipes-taller`, y un bucket **público** `sublitex-archivos` (a revisar).
- **Código:** `tsc` limpio; integración local completa (48/48, flujo 111/111, catálogos 6/6, matriz de 214 rutas, contrato de 447 llamadas); CI de GitHub en verde sobre `main` desde 2026-10-29.
- **No verificado:** qué versión del backend corre en el servidor, si el frontend está desplegado en `https://sipes.sublitex.pe/` y el estado de los secretos del servidor.
- **Decisión D-36 vigente en parte:** servidor en Hetzner con Docker Compose y Traefik (Let's Encrypt) en `https://sipes.sublitex.pe/`, sin staging. **Ya no vigente:** que la base empieza de cero y se restablece antes de abrir.

## Reglas de trabajo

1. Claude no ejecuta `git add`, `commit` ni `push`: lo hace una persona del equipo.
2. Ninguna credencial (claves de base, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, claves de Brevo) se escribe en Git, en `docs/` ni en un chat. Van en el `.env` del servidor o en el gestor de secretos.
3. SQL y migraciones contra producción solo con orden expresa del usuario. El conector MCP se usa en lectura. Las pruebas destructivas van a un PostgreSQL local desechable (`Backend/test/integracion-bk1/ejecutar-integracion.sh`).
4. Antes de cualquier SQL, comprobar el `project_ref` del destino.
5. Las migraciones se aplican con el usuario **propietario** (`prisma migrate deploy`); la API nunca usa el propietario, usa `sipes_app`. Una migración aplicada no se edita.
6. Una migración aplicada a mano por MCP se registra en `_prisma_migrations` con el SHA256 del archivo (en LF) para que `prisma migrate deploy` no intente repetirla.

## Resumen de fases

| Fase | Objetivo | Estado |
| --- | --- | --- |
| 0 | Decisiones de negocio | Casi cerrada; queda el precio del kit y las decisiones de D-65 a D-71 por revisar |
| 1 | Código en `main` y CI en verde | CI verde en octubre; falta commit, PR y CI de los cambios actuales |
| 2 | Seguridad | Pendiente: usuarios de prueba activos, bucket público, secretos |
| 3 | Base de producción | **Hecha** (migraciones, catálogo, rol, buckets); verificaciones menores abiertas |
| 4 | Servidor y despliegue | No verificado |
| 5 | Prueba de humo en producción | Pendiente, con datos identificables (la base no se restablece) |
| 6 | Frontend y aceptación por rol | En curso; ver `PENDIENTES.md` |
| 7 | Uso real y control | El sistema ya opera con datos reales; pasa a control continuo |
| 8 | Después | Respaldos, monitoreo, rotación |

## Fase 0 — Decisiones de negocio

- [x] Adelanto editable, nunca menor al 50 % (D-34); el mínimo por camisetas y conjuntos se eliminó (D-62); precios de la proforma (D-33, D-38); acuerdo de pedido (D-51 a D-63).
- [x] Decisiones del sprint operativo registradas como D-65 a D-71 el 2026-12-03.
- [ ] **Revisar D-65 a D-71 con el negocio.** Se redactaron desde los documentos y las migraciones.
- [ ] **Precio de `KIT_COMPLETO`** (S/45 provisional) y recargo de arquero del kit (S/15, supuesto). Se cambian con una tarifa nueva; no bloquea nada.
- [ ] Réplica, buzo, chaleco, básquet y vóley: ¿producto o recargo?

## Fase 1 — Código y CI

1. [x] CI de GitHub (`build-and-test` con PostgreSQL 15 y `security`) en verde sobre `main` (2026-10-29).
2. [x] Integración local completa y contrato regenerado el 2026-12-03 sobre un PostgreSQL desechable con las 58 migraciones.
3. [ ] (Equipo) Revisar con `git status` y `git diff --stat` los cambios actuales: cuentas por correo, `tipoEvidencia`, ajuste de `matriz-roles.ts`, `openspec/`, `DECISIONES.md` y documentos.
4. [ ] (Equipo) Commit, push y pull request para que corra el CI con estos cambios.
5. [ ] Comprobar que `Backend/` compila con `docker build ./Backend`.
6. [ ] Subir las versiones de las acciones de GitHub (aviso de Node 20) y fijar `ubuntu-24.04`.
7. [ ] El frontend corre `npm run api:tipos` con el `openapi.json` nuevo (214 operaciones).

## Fase 2 — Seguridad

1. [ ] **Desactivar los 8 usuarios de prueba activos** (`test-`, `prueba-`, `qa-`) desde la aplicación, tras decidir cuáles se conservan. Ver `LIMPIEZA_DATOS_PRUEBA.md`.
2. [ ] **Revisar el bucket público `sublitex-archivos`** y decidir si se retira; no crear buckets públicos nuevos.
3. [ ] **Rotar lo que se escribió en conversaciones.** Las claves de `sipes_app` y de usuarios de prueba que pasaron por chats no deben seguir en uso. Confirmar el estado de las rotaciones del 2026-10-23 (`sipes_app`, `service_role`, `postgres`, administrador): no está verificado.
4. [ ] **Secretos de producción** distintos de los de cualquier prueba: `JWT_SECRET` aleatorio de al menos 32 caracteres (el backend no arranca con uno corto), clave de `sipes_app` solo con letras y números y claves de Brevo.
5. [ ] **Revisar que nada sensible esté en el repositorio:** `.env` ignorado por Git; confirmar con el escaneo de secretos del CI.
6. [ ] Decidir qué hacer con `.posit/`, `skills-lock.json`, el `package-lock.json` raíz vacío y `Backend/scripts/limpiar-pedidos-prueba.sql`.

## Fase 3 — Base de producción

Estado verificado el 2026-12-03 con consultas de solo lectura:

1. [x] **Migraciones:** 58 aplicadas, 0 fallidas. La última fue `20261127000000_dni_opcional_cliente` (2026-12-03, por orden expresa).
2. [x] **Rol `sipes_app`** con LOGIN.
3. [x] **Buckets privados** de SIPES creados.
4. [x] **Usuario técnico `sistema@sublitex.com`** activo y **1 configuración de empresa** cargada (datos de la proforma; tiempo de entrega «7 días hábiles», D-45).
5. [x] **Catálogo de Sublitex cargado** (7 productos y 40 tarifas activos).
6. [ ] Comprobar que las 40 tarifas y 7 productos activos corresponden al catálogo (`catalogo-sublitex.json` y `PENDIENTES_CATALOGO_Y_PRECIOS.md`); desactivar lo que sobre.
7. [ ] Verificar la base con las consultas del plan original: RLS activado en las tablas de SIPES, `anon` y `authenticated` sin privilegios, `sipes_app` sin superusuario ni `BYPASSRLS` y sin escritura directa sobre `BloquePedido`, `VersionBloque` ni `Pedido`, y el asesor de seguridad de Supabase.
8. [ ] `npx prisma migrate status` con la URL del propietario (`sipes_app` no puede leer el historial).

## Fase 4 — Servidor y despliegue

El `docker-compose.yml` ya enruta `Host(sipes.sublitex.pe) && PathPrefix(/api)` por Traefik (red externa `botnet`, puerto 3001).

1. [ ] **Confirmar qué versión corre.** Comparar la imagen en ejecución con el código actual; si falta, reconstruir con `docker compose build` y `docker compose up -d`.
2. [ ] **`.env` del servidor** (no en Git): `NODE_ENV=production`, `PORT=3001`, `DATABASE_URL` con `sipes_app.<project_ref>` por el pooler de Supabase, `JWT_SECRET`, `CORS_ORIGINS=https://sipes.sublitex.pe` (nunca `*` ni `localhost`), `TRUST_PROXY=1` (nunca `true`), `FRONTEND_URL=https://sipes.sublitex.pe`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` juntas (la `service_role` en formato JWT `eyJ…`), y las variables de Brevo (remitente y URL de la aplicación). No definir `MIGRATE_DATABASE_URL`.
3. [ ] `GET https://sipes.sublitex.pe/api/salud` responde 200 con el certificado válido; Swagger no está disponible; el login limita a 5 intentos por minuto por IP real.
4. [ ] **Frontend** servido desde la raíz del dominio con su propia regla de Traefik de menor prioridad que `/api`; la URL de la API es `https://sipes.sublitex.pe/api`.
5. [ ] Las migraciones futuras se aplican con el propietario y con orden expresa.

## Fase 5 — Prueba de humo en producción

La base **no se restablece** (D-64). La prueba usa registros identificables y los deja desactivados:

- Cliente y pedido con nombre «PRUEBA <fecha>», creados por un usuario de prueba conocido.
- Al terminar, el pedido se cancela (solo posible hasta `EN_REVISION`) o se completa y se anota como de prueba; sus pagos y registros de cambio no se pueden borrar. Por eso conviene limitar la prueba a lo imprescindible.

Lista de verificación:

- [ ] `GET /api/salud` 200; login del administrador; un usuario por rol y su login.
- [ ] `GET /api/auth/disenadores` como Recepción devuelve diseñadores; `GET /api/auth` como Recepción responde 403.
- [ ] Alta por invitación con Brevo: llega el correo (revisar spam), se activa la cuenta y se inicia sesión; reenvío y vencimiento.
- [ ] Recuperación de contraseña y cambio de correo con Brevo real.
- [ ] Cliente (incluido un `PARTICULAR` sin documento), pedido con producto real y selección de diseñador.
- [ ] Grupos, participantes, prendas y carga masiva; grupo con varios productos; grupo «Por prenda».
- [ ] **Portal del cliente:** emitir el enlace; con el token y sin sesión leer, agregar una prenda y confirmar la Lista; revocar y comprobar el 410.
- [ ] Diseño: crear, subir un mockup (Storage real), aprobar, completar la paleta y cerrar.
- [ ] Costos, confirmación con PDF y aceptación (con captura y sin ella): comprobar el archivo oficial sin marca de agua.
- [ ] Pago con comprobante; anulación con contrapartida; avance a `EN_DISENO`.
- [ ] Preparación con enlaces (CDR obligatorio), banderola de regalo, aprobación y `COLA_PRODUCCION`; inicio y fin por el operario; nesting.
- [ ] Entrega: datos, `codigoRecojo`, clave, `ENTREGADO` por Despacho; registro de regalo.
- [ ] Reabrir Lista o Diseño antes de Producción y comprobar el reemplazo de la confirmación y la invalidación de la preparación; desde cola no se reabre.
- [ ] Seguridad: la Data API de Supabase con la clave anónima no devuelve tablas de SIPES; CORS rechaza un origen no autorizado.
- [ ] Registros del servidor sin errores 5xx inesperados.

## Fase 6 — Frontend y aceptación (UAT)

Ver `PENDIENTES.md`, puntos 4 y 5. Resumen: `tipoEvidencia`, botón del lote, corrección de correo, tipos regenerados, y recorrer un pedido de punta a punta con una persona de cada rol, registrando por fase qué se verificó y qué quedó pendiente.

## Fase 7 — Uso real y control

El sistema ya opera con datos reales. En lugar de una «apertura»:

1. [ ] Enviar el lote de verificación de correo, esperar a que las 28 cuentas verifiquen y entonces exigir la verificación al iniciar sesión.
2. [ ] Mantener solo usuarios reales activos y desactivar los de prueba.
3. [ ] Registrar defectos nuevos con caso, resultado esperado y resultado observado.
4. [ ] Revisar con el negocio los precios que muestran las confirmaciones frente a lo que se cobraba en el Excel.

## Fase 8 — Después

- [ ] **Respaldos:** confirmar la política de respaldos de Supabase y probar una restauración. Es la única red de seguridad real porque los datos ya no son desechables.
- [ ] **Monitoreo:** vigilar `GET /api/salud` desde fuera del servidor y revisar los registros del contenedor.
- [ ] **Rotación de secretos:** definir cada cuánto se rotan `JWT_SECRET`, la clave de `sipes_app`, la `service_role` y la clave de Brevo.
- [ ] **Cambios de base:** siempre con una migración nueva, probada primero en un PostgreSQL local o en el CI, aplicada con el propietario y con orden expresa, y reflejada en `Backend/prisma/` y `Z_Nuevo/`.
- [ ] **Documentación:** actualizar `ESTADO_PROYECTO.md`, `PENDIENTES.md` y este plan con fechas y evidencia.

## Plan de reversa

- **Aplicación:** volver a la imagen anterior del contenedor. Es la reversa más simple y segura.
- **Base de datos:** las migraciones no se revierten; una migración defectuosa se corrige con otra. El último recurso es restaurar un respaldo, con pérdida de los datos posteriores; por eso la fase 8 exige probar la restauración.
- **Datos mal cargados:** el catálogo se corrige creando tarifas nuevas con fecha de inicio; usuarios y clientes se desactivan, no se borran.

## Riesgos y cómo se cubren

| Riesgo | Cobertura |
| --- | --- |
| SQL o migración equivocada sobre datos reales | Orden expresa del usuario, comprobar `project_ref`, MCP solo en lectura |
| Datos de prueba que no se pueden borrar | Prueba de humo mínima con registros «PRUEBA»; cancelar o desactivar |
| Usuarios de prueba activos con claves de prueba | Fase 2, paso 1 |
| Bucket público con archivos | Fase 2, paso 2 |
| Una credencial usada en pruebas llega a producción | Fase 2: secretos nuevos y distintos |
| Fallo de Storage o de claves de Supabase | `SUPABASE_URL` y `service_role` en formato JWT; subir un mockup real en la prueba de humo |
| Bloqueo del login por usuarios detrás de un proxy | `TRUST_PROXY=1` |
| Correos de invitación o recuperación en spam | Revisar remitente y dominio de Brevo; probar con Gmail |
| El navegador bloquea el frontend por CORS | Probar desde el dominio real; no abrir `localhost` en producción |
| Tipos del frontend desactualizados | Fase 1, paso 7 |
| Precio del kit sin definir | Valor provisional de S/45 que se corrige con una tarifa nueva |
| Pérdida de datos sin respaldo probado | Fase 8: probar la restauración |

## Quién hace qué

- **Equipo (humano):** commit, push y pull request, credenciales y paneles de Supabase, servidor, DNS, despliegue del frontend y aplicación de migraciones o su orden expresa.
- **Frontend:** `tipoEvidencia`, botón del lote, corrección de correo, tipos generados y pruebas por rol.
- **Claude:** corregir fallos del CI, regenerar los documentos y contratos, ejecutar consultas de solo lectura, preparar el SQL y mantener `DECISIONES.md`, `ESTADO_PROYECTO.md` y `openspec/`, siempre sin `git` y sin credenciales en texto.
