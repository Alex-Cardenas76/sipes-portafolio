BEGIN;

-- Los usuarios y los clientes no se eliminan: se desactivan (Usuario.activo, Cliente.activo)
-- para conservar su historial. Se retira el último permiso de borrado que conservaba
-- el rol de la aplicación; las llaves foráneas ya impedían borrar a quien tuviera registros.
REVOKE DELETE ON "Usuario", "Cliente" FROM sipes_app;

COMMIT;
