BEGIN;

-- R-L08 y R-L09: sipes_validar_disenadores_pedido() es una función de trigger (BEFORE INSERT OR UPDATE OF
-- "disenadorId", "coDisenadorId" ON "Pedido") y no debe poder invocarse directamente. La migración
-- 20261026000000 la creó sin retirar el EXECUTE que PostgreSQL concede a PUBLIC por defecto; el resto de las
-- funciones de trigger de SIPES ya carecen de él. El trigger sigue funcionando porque PostgreSQL no comprueba
-- EXECUTE sobre la función de un trigger al dispararlo, y la función llama a sipes_validar_rol(), sobre la que
-- sipes_app conserva EXECUTE.
REVOKE EXECUTE ON FUNCTION sipes_validar_disenadores_pedido() FROM PUBLIC;

COMMIT;
