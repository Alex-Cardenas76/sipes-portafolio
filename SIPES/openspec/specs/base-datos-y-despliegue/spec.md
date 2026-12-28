# base-datos-y-despliegue Specification

## Purpose

Fijar qué base es la de producción, con qué rol escribe la aplicación, cómo se aplican las migraciones y cómo se prueba sin riesgo.

## Requirements

### Requirement: Production Database
El proyecto de Supabase `vwcxibxfjfimpvgztbrv` SHALL tratarse como la base de **producción** con datos reales (D-64). No SHALL existir otra base «oficial» ni de pruebas en la nube.

#### Scenario: Se necesita ejecutar SQL o una migración
- **WHEN** hace falta aplicar SQL o una migración a esa base
- **THEN** el usuario lo ejecuta o lo ordena de forma expresa; el conector MCP se usa solo para lectura

#### Scenario: Pruebas destructivas o de integración
- **WHEN** se ejecutan pruebas de integración o que modifican datos
- **THEN** corren contra un PostgreSQL local desechable con las migraciones aplicadas, nunca contra producción

### Requirement: Non-Owner Application Role
La aplicación SHALL conectarse con el rol `sipes_app`, que no es superusuario ni tiene `BYPASSRLS`, y SHALL NOT usar el propietario de la base. Las migraciones se aplican con el propietario mediante `prisma migrate deploy`.

#### Scenario: Escritura directa sobre tablas protegidas
- **WHEN** `sipes_app` intenta escribir directamente sobre `BloquePedido` o `VersionBloque`, o actualizar `Pedido`
- **THEN** la base lo rechaza; esos cambios pasan por funciones SQL de dominio

### Requirement: Applied Migrations Are Immutable
Una migración ya aplicada SHALL NOT editarse; un defecto se corrige con una migración nueva.

#### Scenario: Estado de migraciones
- **WHEN** se compara el repositorio con producción
- **THEN** `_prisma_migrations` debe listar las migraciones del repositorio; a 2026-12-03 faltaba `20261127000000_dni_opcional_cliente` (57 de 58) y se aplicó ese mismo día (58 de 58)

### Requirement: Append-Only History
`Pago`, `RegistroCambio` y `VersionBloque` SHALL rechazar `UPDATE` y `DELETE` mediante disparadores. Una limpieza de datos NO SHALL usarse sobre producción sin identificar antes los registros y sus dependencias.

#### Scenario: Script de limpieza de pruebas
- **WHEN** alguien propone ejecutar `Backend/scripts/limpiar-pedidos-prueba.sql`
- **THEN** no se ejecuta: hace `TRUNCATE` de pedidos y la base ya contiene datos reales

### Requirement: Health Endpoint
`GET /api/salud` SHALL responder 200 cuando la aplicación alcanza la base y 503 si no; el `HEALTHCHECK` del `Dockerfile` lo consulta.

#### Scenario: Base inalcanzable
- **WHEN** la base no responde
- **THEN** el endpoint responde 503

### Requirement: Production Configuration Guard
Con `NODE_ENV=production`, el backend SHALL negarse a arrancar si `JWT_SECRET` tiene menos de 32 caracteres o es el valor de ejemplo, o si `CORS_ORIGINS` contiene `*`. `TRUST_PROXY` SHALL ser un número de proxies y se rechaza `true` (D-20). Swagger no se publica en producción.

#### Scenario: Secreto corto en producción
- **WHEN** el proceso arranca con `NODE_ENV=production` y un `JWT_SECRET` de 10 caracteres
- **THEN** el proceso se detiene con el motivo

## Trazabilidad

D-16, D-17, D-20, D-36, D-64; `AGENTS.md`; `docs/ia/ROL_BD_APLICACION.md`; `Backend/prisma/migrations/` (58); `Backend/src/core/salud/`; `Backend/test/integracion-bk1/ejecutar-integracion.sh`. Lectura de producción del 2026-12-03: 57 migraciones aplicadas, 0 fallidas.
