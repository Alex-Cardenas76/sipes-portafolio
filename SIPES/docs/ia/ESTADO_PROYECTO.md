# Estado verificable del proyecto

Estado consolidado al **2026-12-03**. Este archivo resume qué está implementado, probado y aplicado, con la evidencia que lo respalda. Lo que falta está en `PENDIENTES.md`; las decisiones, en `DECISIONES.md`; el comportamiento por dominio, en `openspec/`.

Distinguir siempre: **propuesto**, **escrito en esquema o SQL**, **implementado en backend**, **probado** y **desplegado**. Que algo figure en un documento no significa que esté aplicado a una base.

## Resumen

- SIPES es un backend NestJS 10 + Prisma 5 + PostgreSQL (Supabase) sobre el modelo `Z_Nuevo`. El frontend vive en otro repositorio.
- La base de Supabase `vwcxibxfjfimpvgztbrv` es **producción** con datos reales (D-64). Tiene las **58 migraciones** del repositorio aplicadas y 0 fallidas.
- El código está terminado en BK1, BK2 y BK3; lo que queda es probar en pantalla, el frontend de las últimas funciones, la seguridad de producción y confirmar el despliegue (ver `PENDIENTES.md`).
- No hay un entorno de pruebas en la nube: las pruebas con escritura se hacen en un PostgreSQL local desechable.

## Evidencia de calidad (2026-12-03)

| Comprobación | Resultado |
| --- | --- |
| `tsc --noEmit` en `Backend/` | Sin errores |
| Jest completo | 990 pruebas en 88 suites, todas aprobadas |
| Integración (`ejecutar-integracion.sh`) contra PostgreSQL local con las 58 migraciones y el rol `sipes_app` | `integracion-bk1` 48/48, `flujo-completo` 111/111, `cargar-catalogos` 6/6 |
| Matriz de roles | 214 rutas y 1712 llamadas sin incumplimientos (`MATRIZ_ROLES.md`) |
| Contrato HTTP de BK1 / contrato completo | 102 llamadas / 447 llamadas coinciden con el OpenAPI |
| `openapi.json` publicado | 214 operaciones en 167 rutas, incluye `POST /api/auth/verificacion-correo/lote` y `tipoEvidencia` |
| CI de GitHub (`build-and-test`, `security`) | En verde sobre `main` desde 2026-10-29; no corrió aún con los cambios locales |

Cobertura de Jest (2026-10-23): 73,9 % de sentencias; la más baja está en `diseno.service`, `proforma-pdf.service`, `enlace-cliente.service` y `prendas.service`, cuyo flujo sí cubre la integración. Las pruebas Jest son contractuales y no sustituyen las pruebas de triggers en PostgreSQL real.

## Base de producción (lectura de solo consulta, 2026-12-03)

- **Migraciones:** 58 aplicadas, 0 fallidas. La `20261127000000_dni_opcional_cliente` se aplicó ese día por orden expresa del usuario y se registró en `_prisma_migrations`.
- **Datos:** 7 pedidos (3 `ENTREGADO`, 1 `EN_DISENO`, 1 `EN_REVISION`, 1 `EN_RECOLECCION`, 1 `CANCELADO`), 12 clientes, 506 registros de cambio, 7 productos y 40 tarifas activos.
- **Usuarios:** 49, de los cuales 30 activos (8 administradores, 7 recepcionistas, 4 de diseño, 6 operarios y 5 de despacho). 28 activos sin correo verificado y 8 activos con correo `test-`, `prueba-` o `qa-`.
- **Roles y Storage:** `sipes_app` con LOGIN; buckets privados `sipes-mockups`, `sipes-fuentes`, `sipes-proformas`, `sipes-taller`; bucket **público** `sublitex-archivos` (a revisar).
- **Otros:** usuario técnico `sistema@sublitex.com` activo y una configuración de empresa cargada.

## Estado por dominio

Todos los dominios están **implementados en el backend, probados con el rol `sipes_app` en PostgreSQL local y con sus migraciones aplicadas en producción**. «Pendiente» se refiere a la prueba en pantalla o al frontend.

| Dominio | Código (`Backend/src/modules/`) | Qué incluye | Pendiente |
| --- | --- | --- | --- |
| Identidad y cuentas | `1-nucleo-comercial/auth` | Login con JWT de 24 h, cinco roles, invitación, recuperación, cambio y verificación de correo, lote de verificación, desactivación sin borrado (D-17, D-20, D-65) | Brevo real (vencimiento, reenvío, spam); frontend del lote; exigir verificación al login |
| Clientes | `clientes` | Tipos de cliente, contactos con un principal, documento opcional solo para `PARTICULAR` (D-05, D-06, D-70) | — |
| Catálogos y tarifas | `catalogos` | Productos, tallas, atributos, ubicaciones y tarifas versionadas con base `PRENDA` o `CAMISETA` (D-24) | Revisar productos y tarifas de más; precio del kit |
| Pedidos y bloques | `pedidos`, `bloques` | Diez estados, cancelación (solo hasta `EN_REVISION`), cierre y reapertura de Lista y Diseño con snapshots inmutables, cierre automático de Comercial (D-58) | Corregir R-A08 del catálogo |
| Grupos y Lista | `2-operacion-prendas` | Grupos, participantes, prendas, carga masiva, excepciones, personalizaciones, corte común o «Por prenda», grupos con varios productos, borrado ordenado y protección con Lista cerrada (D-46, D-67, D-68, D-69) | Recorrido «Por prenda» en pantalla y PDF con cortes mezclados |
| Enlace del cliente | `enlace-cliente`, `documentos-fuente` | Un enlace por pedido de 7 días, portal público por token, archivos fuente (D-03, D-04, D-30) | Probar con un enlace de cliente real |
| Diseño | `3-diseno` | Diseños, versiones, aprobación, paleta, configuración, borrado de colores libres y de diseños en borrador (D-71) | Recorrido de versiones y borrado en pantalla |
| Reglas del pedido | `bloques/minimos-pedido.ts`, `regalos` | Mínimos de mangas, shorts, faldas y medias; tela del pedido; regalos individuales; entrega del regalo (D-41 a D-48, D-56, D-61, D-62) | Decidir réplica, buzo, chaleco, básquet y vóley |
| Costos | `comercial/costos` | Versiones de costos, recálculo tras reapertura, adelanto del 50 % al 100 %, ajustes con motivo (D-51, D-52, D-55) | Decisiones de precio abiertas |
| Documentos comerciales | `comercial` | Confirmación obligatoria y proforma opcional, aceptación con fecha y canal, PDF generado por el frontend, `tipoEvidencia` (D-37 a D-39, D-49, D-50, D-53, D-54) | PDF sin marca en pantalla; el frontend debe leer `tipoEvidencia` |
| Pagos y entrega | `comercial`, `entrega` | Pagos con saldo, anulación por contrapartida, recojo, envío con agencia y guía, clave, regalo entregado, entrega por Recepción (D-13, D-19, D-28, D-29) | — |
| Preparación | `4-taller-produccion/preparacion`, `banderolas` | Partes por tela, enlaces a CDR y ZIP, banderolas de regalo con referencia, revisión y aprobación, lista nominal de la versión aceptada (D-58, D-60, D-63, D-66) | Permisos de Drive en pruebas con usuarios reales |
| Nesting y producción | `nesting`, `produccion` | Nesting por tela con consumo proporcional, cola, inicio y fin por el operario (D-27) | — |
| Auditoría | `5-auditoria` | `RegistroCambio` inmutable, notificaciones internas, solicitudes de cambio | — |
| Núcleo | `core/` | Convención de API (D-18), rol no propietario, Storage privado, correo con Brevo, salud y `HEALTHCHECK` | — |

## Cuentas del personal (D-65)

- **Alta por invitación:** Administración crea la cuenta con correo y rol; Brevo envía un enlace de un solo uso (24 h) para verificar el correo y crear la contraseña. Una cuenta pendiente no inicia sesión; reenviar invalida el enlace anterior y admite corregir el correo.
- **Recuperación:** respuesta genérica, solo para cuentas activas con correo verificado, enlace de 30 minutos; cambiar la contraseña invalida las sesiones anteriores.
- **Cambio de correo:** lo inicia solo Administración; el correo anterior sigue vigente hasta confirmar el nuevo (24 h) y se avisa al buzón anterior.
- **Transición:** `POST /api/auth/verificacion-correo/lote` (solo Administrador, 1 por minuto) envía el enlace a las cuentas activas sin verificar y responde `{ enviados, fallidos, omitidas }`. El login aún no exige correo verificado.
- Archivos: `auth/invitacion.service.ts`, `recuperacion.service.ts`, `cambio-correo.service.ts`, `core/correo/`; pruebas `cuentas-correo.spec.ts` y las suites de `auth`. Migraciones `20261124000000` a `20261124000002`.

## Cómo se prueba y se regenera el contrato

1. Levantar un PostgreSQL local desechable (por ejemplo con `initdb` en una carpeta temporal y puerto 54329, zona horaria UTC), crear la base plantilla con `preparar-roles.sql`, aplicar las migraciones con `prisma migrate deploy` y compilar (`npm run build`).
2. Ejecutar `Backend/test/integracion-bk1/ejecutar-integracion.sh` con `PGADMIN_URL`, `PGPLANTILLA`, `PGUSUARIO_DUENO` y `PGCLAVE_DUENO`; con `SIPES_FLUJO_CONTRATO_SALIDA=<carpeta>` guarda `openapi.json` y `ejemplos.json`, que se copian a `docs/ia/contrato-api-completo/`.
3. El markdown de la matriz de roles se genera aparte: `SIPES_MATRIZ_SALIDA=../docs/ia` con `matriz-roles.ts` (el script principal limpia esa variable).
4. `POST /api/auth/login` y `POST /api/auth/verificacion-correo/lote` están en `OMITIR` de la matriz porque su límite de peticiones devuelve 429 antes de la autenticación.
5. Si se reutiliza el clúster local, el rol `sipes_app` persiste y `prisma migrate deploy` falla en `20261020000003`: crear un clúster nuevo en cada repetición.

Nunca contra Supabase: la base es producción (D-64).

## Despliegue

- **Decisión (D-36, parcial):** servidor en Hetzner con Docker Compose y Traefik (Let's Encrypt), dominio `https://sipes.sublitex.pe/`, sin staging. `docker-compose.yml` enruta `/api` por Traefik; `GET /api/salud` y el `HEALTHCHECK` del `Dockerfile` detectan una instancia enferma.
- **Endurecimiento:** con `NODE_ENV=production` el backend no arranca si `JWT_SECRET` tiene menos de 32 caracteres o es el valor de ejemplo, ni si `CORS_ORIGINS` contiene `*`; `TRUST_PROXY` debe ser un número de proxies; los archivos solo se entregan con URLs firmadas de buckets privados.
- **No verificado:** qué versión corre en el servidor ni si el frontend está desplegado. Plan en `PLAN_PRODUCCION.md`.

## Historia resumida

| Fecha | Hito |
| --- | --- |
| 2026-10-19/20 | Esquema `Z_Nuevo`, seis migraciones iniciales y retiro del modelo anterior con respaldo verificado (D-16) |
| 2026-10-21 | BK1, BK2 y BK3 implementados y probados en PostgreSQL desechable |
| 2026-10-22/23 | Anulación de pagos, usuarios y clientes sin borrado, tarifas con base de cálculo, respuestas tipadas, endpoint de salud, catálogo cargado |
| 2026-10-26/28 | Ficha de pedido, carga masiva por lotes, 16 migraciones, decisiones D-27 a D-36 |
| 2026-11-05 | Proforma como documento con número de cotización (D-37 a D-39) |
| 2026-11-06/07 | Reglas de pedido (mínimos, regalo, mangas), corte por grupo, confirmación de pedido |
| 2026-11-10 | Firma por nombre y DNI; entrega por Recepcionista |
| 2026-11-11 | Acuerdo de pedido en 12 pasos (costos, adelanto y saldo, regalos individuales, reapertura desde diseño, banderolas) y guía final |
| 2026-11-24 | Cuentas por invitación con Brevo, recuperación y cambio de correo |
| 2026-11-25/28 | Sprint operativo: borrado de colores y diseños, enlaces de Preparación, corte «Por prenda», grupos protegidos por Lista |
| 2026-12-01/02 | Grupos con varios productos, `tipoEvidencia`, política de acceso perdido, lote de verificación |
| 2026-12-03 | D-64 (producción), migración `dni_opcional_cliente`, contrato regenerado, OpenSpec vigente, D-65 a D-71 |
