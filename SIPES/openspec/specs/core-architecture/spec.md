# core-architecture Specification

## Purpose

Convenciones transversales de la API: autenticación, roles, formato de respuestas, errores y almacenamiento de archivos.

## Requirements

### Requirement: JWT Authentication Boundary
NestJS SHALL ser la frontera de autenticación con JWT propio (D-17). Cada petición protegida SHALL validar firma y caducidad y consultar `Usuario.activo` y `Usuario.rol` vigentes. El cliente NO SHALL elegir el usuario ni el enlace que se pasa a SQL: el actor sale de la autenticación.

#### Scenario: Usuario inexistente o inactivo
- **WHEN** llega un JWT válido de un usuario que no existe o está inactivo
- **THEN** la respuesta es 401

#### Scenario: Rol sin permiso
- **WHEN** un rol no incluido en `@Roles` llama a una ruta protegida
- **THEN** la respuesta es 403

### Requirement: Five Roles
Los roles SHALL ser `ADMINISTRADOR`, `RECEPCIONISTA`, `DISENO`, `OPERARIO_PRODUCCION` y `DESPACHO` (D-13). Los grupos de roles de `core/decorators/roles.decorator.ts` son: `ROLES_COMERCIAL` y `ROLES_GESTION_LISTA` (Administrador y Recepcionista), `ROLES_DISENO` (Administrador y Diseño), `ROLES_GESTION_DISENO` (Administrador, Recepcionista y Diseño), `ROLES_DISENO_APROBACION` (Administrador y Recepcionista), `ROLES_ACUSE_DISENO` (Administrador y Diseño) y `ROLES_TODOS`.

#### Scenario: Matriz de roles
- **WHEN** se ejecuta `matriz-roles.ts`
- **THEN** toda ruta protegida rechaza sin token, con JWT inválido y con usuario inexistente; cada rol sin permiso recibe 403 y ningún rol con permiso recibe 401 ni 5xx (214 rutas, 1712 llamadas el 2026-12-03)

### Requirement: Response Convention
Las respuestas SHALL ocultar campos internos (`actualizadoEn`, hashes e identificadores de auditoría), expresar el dinero como texto decimal con dos posiciones, las fechas en ISO 8601 UTC, y usar nombres de campo y mensajes en español (D-18). Las respuestas avisan si hay archivo con `tienePdf`, `tienePdfFirmado`, `tieneComprobante` y `tienePreview` sin exponer la referencia privada (D-26).

#### Scenario: Contrato publicado
- **WHEN** se regenera el contrato con `ejecutar-integracion.sh`
- **THEN** `docs/ia/contrato-api-completo/openapi.json` coincide con las llamadas reales (447 llamadas el 2026-12-03, 167 rutas)

### Requirement: Database Rule Errors
Los errores de reglas de la base SHALL llegar al cliente con 400, 403, 404 o 409 según corresponda y con el motivo; no SHALL aparecer como 500.

#### Scenario: Bloque cerrado
- **WHEN** se intenta borrar una prenda con la Lista cerrada
- **THEN** el filtro global responde con el motivo «El bloque LISTA está cerrado»

### Requirement: Rate Limits
El login SHALL limitarse a 5 intentos por minuto por IP; el reenvío de invitaciones, la recuperación y el cambio de correo tienen límites propios; el envío en lote de verificación de correo se limita a 1 por minuto.

#### Scenario: Exceso de intentos
- **WHEN** se supera el límite de una ruta
- **THEN** la respuesta es 429 antes de evaluar la autenticación

### Requirement: Private File Storage
Los archivos SHALL guardarse en buckets privados (`sipes-mockups`, `sipes-fuentes`, `sipes-proformas`, `sipes-taller`) y entregarse solo mediante URLs firmadas o descarga autenticada. Los módulos que usan Supabase exigen `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` juntas.

#### Scenario: Configuración incompleta
- **WHEN** solo una de las dos variables de Supabase está definida
- **THEN** el backend no arranca

### Requirement: Transactional Email
El correo transaccional SHALL enviarse por Brevo desde `core/correo`; las credenciales viven solo en el backend.

#### Scenario: Rechazo del proveedor
- **WHEN** Brevo rechaza el envío
- **THEN** el módulo lo informa al llamador sin exponer credenciales

## Trazabilidad

D-17, D-18, D-20, D-26; `Backend/src/core/` (decorators, filters, guards, interceptors, correo, storage, salud); `docs/ia/MATRIZ_ROLES.md`; `docs/ia/GUIA_BACKEND_PARA_FRONTEND.md`.
