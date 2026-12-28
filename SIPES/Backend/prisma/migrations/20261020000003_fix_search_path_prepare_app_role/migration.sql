BEGIN;

-- Corrige la única función que aún heredaba search_path de la sesión.
ALTER FUNCTION public.sipes_exigir_contacto_principal_cliente()
  SET search_path = public, pg_temp;

-- Rol de grupo sin acceso operativo. La identidad y los permisos por módulo
-- se habilitarán solo cuando el backend tenga un contrato de autenticación.
CREATE ROLE sipes_app
  NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

COMMIT;
