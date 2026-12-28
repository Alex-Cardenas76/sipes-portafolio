# auth Specification

## Purpose

Cuentas del personal: login, alta por invitación, recuperación de contraseña, verificación y cambio de correo, activación y desactivación.

## Requirements

### Requirement: Login With Existing JWT
El login SHALL emitir el JWT propio, que caduca a las 24 horas. Una cuenta con invitación pendiente NO SHALL poder iniciar sesión. Una cuenta activada usa el mismo login.

#### Scenario: Cuenta pendiente
- **WHEN** una cuenta con invitación sin aceptar intenta iniciar sesión
- **THEN** el acceso se rechaza

### Requirement: Invitation Onboarding
Administración SHALL dar de alta a un trabajador con correo y rol (`POST /api/auth/invitaciones`); el sistema envía un enlace temporal de un solo uso para verificar el correo y crear la contraseña (`POST /api/auth/invitaciones/aceptar`). El enlace se guarda como hash y vence a las 24 horas. Reenviar (`POST /api/auth/invitaciones/:id/reenviar`) invalida el enlace anterior y admite un `email` corregido; responde 409 si el correo ya existe.

#### Scenario: Reenvío
- **WHEN** Administración reenvía una invitación pendiente
- **THEN** el enlace anterior deja de servir y el nuevo es el único válido

#### Scenario: Entrega fallida
- **WHEN** el correo no pudo enviarse
- **THEN** la respuesta lo indica con `correoEnviado: false`

### Requirement: Password Policy
La contraseña SHALL tener entre 10 y 72 caracteres (D-20).

#### Scenario: Contraseña corta
- **WHEN** se envía una contraseña de menos de 10 caracteres
- **THEN** la respuesta es 400

### Requirement: Password Recovery
`POST /api/auth/recuperar-contrasena` SHALL responder de forma genérica y con límite de intentos; solo envía enlace a cuentas activas con correo verificado. El enlace dura 30 minutos, se guarda con hash y se consume al usarse (`POST /api/auth/restablecer-contrasena`). Cambiar la contraseña invalida el enlace y las sesiones anteriores (versión de sesión).

#### Scenario: Correo inexistente
- **WHEN** se pide recuperación para un correo que no existe
- **THEN** la respuesta es igual a la de un correo existente

#### Scenario: Sesiones previas
- **WHEN** se restablece la contraseña
- **THEN** los JWT emitidos antes dejan de ser válidos

### Requirement: Email Change By Administration
Solo Administración SHALL iniciar un cambio de correo (`POST /api/auth/:id/cambio-correo`). El enlace de confirmación vence a las 24 horas y el correo anterior sigue siendo el de acceso hasta confirmarlo (`POST /api/auth/verificar-correo`); se conservan ID, rol e historial. Al confirmar se revocan las sesiones y los enlaces de recuperación anteriores y se intenta avisar al buzón anterior si estaba verificado.

#### Scenario: Cambio pendiente
- **WHEN** el cambio de correo aún no se confirmó
- **THEN** el usuario sigue entrando con el correo anterior

### Requirement: Transition Of Existing Accounts
`POST /api/auth/verificacion-correo/lote` (solo Administrador, 1 por minuto) SHALL enviar el enlace de verificación a las cuentas activas con el correo sin verificar y responder `{ enviados, fallidos, omitidas }`. El inicio de sesión NO SHALL exigir correo verificado hasta que todas las cuentas lo estén.

#### Scenario: Cuentas anteriores a las invitaciones
- **WHEN** una cuenta activa tiene `correoVerificadoEn` nulo
- **THEN** conserva el acceso, pero no puede recuperar su contraseña hasta verificar el correo

### Requirement: Accounts Are Deactivated, Not Deleted
Usuarios SHALL desactivarse (`PATCH /api/auth/:id/desactivar`), no borrarse (R-B10). Nadie desactiva su propia cuenta, el usuario `sistema@sublitex.com` no se desactiva ni cambia de rol, y no se desactiva ni degrada al último administrador activo.

#### Scenario: Último administrador
- **WHEN** se intenta desactivar al único administrador activo
- **THEN** la operación se rechaza

### Requirement: Designers Listing
`GET /api/auth/disenadores` SHALL estar disponible para Administrador y Recepcionista; el listado completo de usuarios (`GET /api/auth`) no lo está para Recepción (403).

#### Scenario: Recepción lista usuarios
- **WHEN** Recepción llama a `GET /api/auth`
- **THEN** la respuesta es 403

## Trazabilidad

D-17, D-20; migraciones `20261124000000_invitaciones`, `20261124000001_recuperacion_password`, `20261124000002_cambio_correo`; `Backend/src/modules/1-nucleo-comercial/auth/` (`invitacion.service.ts`, `cambio-correo.service.ts`, `cuentas-correo.spec.ts`); `docs/ia/GUIA_BACKEND_PARA_FRONTEND.md` 3.5. Producción (2026-12-03): 30 usuarios activos, 28 sin correo verificado.
