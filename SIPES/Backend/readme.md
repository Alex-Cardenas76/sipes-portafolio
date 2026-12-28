# SIPES — Backend API

API REST de SIPES (Sublitex) con **NestJS 10**, **Prisma 5** y **PostgreSQL** (Supabase). Autenticación con JWT propio; archivos en Supabase Storage con buckets privados y URLs firmadas.

Estado del proyecto, decisiones y pendientes: [`../docs/ia/`](../docs/ia/README.md). Estructura de módulos: [`src/README.md`](src/README.md).

## Requisitos

- Node.js 22 (el `Dockerfile` usa 22; el CI, 24).
- npm 10 o superior.
- PostgreSQL 15 o superior con la extensión `pgcrypto` y zona horaria **UTC**. En Supabase ya es así.
- Un proyecto de Supabase (o una base con los roles `anon`, `authenticated` y `service_role` que exigen las migraciones) y, para archivos, Supabase Storage.

## Puesta en marcha

```bash
cd Backend
npm install --legacy-peer-deps
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env
npx prisma generate
npm run start:dev
```

El servidor escucha en `PORT` (3001 por defecto). Fuera de producción, Swagger está en `http://localhost:3001/api/docs`.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto del servidor. Por defecto 3001. |
| `NODE_ENV` | `development`, `test` o `production`. En producción se oculta Swagger y se validan los secretos. |
| `DATABASE_URL` | Conexión como `sipes_app.<ref>` por el pooler de Supabase. **Nunca** el usuario dueño de la base. |
| `JWT_SECRET` | Secreto del JWT. En producción debe tener al menos 32 caracteres y no ser el valor de ejemplo, o el arranque falla. |
| `CORS_ORIGINS` | Dominios del frontend separados por comas. En producción `*` hace fallar el arranque. |
| `TRUST_PROXY` | Número de proxies delante del backend (por ejemplo `1`); vacío si no hay. `true` no se acepta. Sin él, tras un proxy todos los usuarios comparten IP y el límite de 5 logins por minuto los bloquea entre sí. |
| `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` | Deben definirse **juntas** o ninguna. Sin ellas los endpoints con archivos responden 503. La clave debe ser la `service_role` en formato JWT (`eyJ...`). |
| `SUPABASE_FUENTES_BUCKET`, `SUPABASE_MOCKUPS_BUCKET`, `SUPABASE_PROFORMAS_BUCKET`, `SUPABASE_TALLER_BUCKET` | Nombres de los cuatro buckets privados (`sipes-fuentes`, `sipes-mockups`, `sipes-proformas`, `sipes-taller`). Deben existir. |
| `FRONTEND_URL` | URL pública del frontend, para armar los enlaces del cliente. |

Para cambiar de base de datos (por ejemplo, de la de pruebas a la oficial) solo se cambian `DATABASE_URL`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, más los secretos del servidor.

## Base de datos

El esquema y las 16 migraciones están en `prisma/` (ver [`prisma/README.md`](prisma/README.md)).

- Las migraciones se aplican con el usuario dueño de la base: `npx prisma migrate deploy`. `sipes_app` no tiene permisos de esquema.
- **No hay seed.** Los catálogos y las tarifas de Sublitex se cargan por la API con `npm run catalogos:cargar` (simula por defecto; con `-- --aplicar` crea lo que falta, nunca modifica ni borra; ver `../docs/ia/PENDIENTES_CATALOGO_Y_PRECIOS.md`). Los usuarios los crea el administrador (`POST /api/auth/register`); en una base nueva, el primero (junto con el usuario técnico `sistema@sublitex.com`) se crea con el SQL que genera `npm run usuarios:sql` (ver `scripts/generar-sql-usuarios-iniciales.ts` y `../docs/ia/PLAN_PRODUCCION.md`).
- No aplicar SQL a una base real sin una orden expresa.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run start:dev` | Servidor con recarga. |
| `npm run build` | Compila a `dist/`. |
| `npm start` | Ejecuta `dist/main`. |
| `npm test` | Pruebas unitarias (Jest, 393 pruebas). |
| `npm run test:cov` | Pruebas con cobertura. |
| `npm run prisma:generate` | Regenera el cliente de Prisma. |
| `npm run catalogos:sql` | Regenera `prisma/datos/catalogo-sublitex.sql` (el mismo catálogo en SQL para pegar en Supabase) desde el JSON. |
| `npm run catalogos:cargar` | Carga los catálogos y tarifas de Sublitex por la API (requiere `SIPES_API_URL`, `SIPES_ADMIN_EMAIL` y `SIPES_ADMIN_PASSWORD`). |
| `npx jest --config ../docs/archivo/Z_Nuevo_v0.3/jest.config.cjs --runInBand` | Pruebas contractuales del diseño inicial v0.3 (44; congeladas, no cubren los cambios posteriores). |

## Pruebas de integración

`test/integracion-bk1/` ejecuta el flujo completo por HTTP contra una PostgreSQL desechable con el rol `sipes_app`, recorre la matriz de roles de todos los endpoints y verifica el contrato de la API (BK1, BK2 y BK3). **Solo para bases desechables**: ver [`test/integracion-bk1/README.md`](test/integracion-bk1/README.md). El CI las corre con PostgreSQL 15.

## Despliegue

El `Dockerfile` construye la imagen (Node 22) y ejecuta `dist/main.js` con `NODE_ENV=production`. Incluye un `HEALTHCHECK` que consulta `GET /api/salud` (público, sin límite de peticiones): responde `200 {"estado":"ok"}` si la API y la base de datos contestan, y `503 {"estado":"error"}` si la base no contesta en 2 segundos, sin detalles internos. `../docker-compose.yml` la publica detrás de Traefik. Antes de arrancar en producción hay que definir todas las variables de la tabla anterior; la lista de verificación está en [`../docs/ia/PENDIENTES.md`](../docs/ia/PENDIENTES.md).

## Roles

`ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION` y `DESPACHO`. El cliente externo no es un usuario: entra solo por el enlace del pedido (`/api/publico/lista/:token`).

## Endpoints

Contrato completo para el frontend: [`../docs/ia/GUIA_BACKEND_PARA_FRONTEND.md`](../docs/ia/GUIA_BACKEND_PARA_FRONTEND.md) y `../docs/ia/contrato-api-completo/openapi.json`. Fuera de producción, Swagger en `/api/docs`.
