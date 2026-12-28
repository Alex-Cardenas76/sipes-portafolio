-- Limpieza de pedidos de prueba en la base de PRUEBAS (vwcxibxfjfimpvgztbrv).
-- NO EJECUTAR sin revisar docs/ia/LIMPIEZA_DATOS_PRUEBA.md y sin orden expresa.
--
-- Conserva: Usuario, Cliente, ClienteContacto, catálogos (TipoProducto, TallaCatalogo, Atributo, ValorAtributo,
-- UbicacionPersonalizacion, UbicacionTipoProducto), Tarifa, ConfiguracionEmpresa, ContadorGlobal y _prisma_migrations.
-- Borra: todos los pedidos y todo lo que cuelga de ellos.
--
-- TRUNCATE no dispara los triggers de solo-anexar (Pago, RegistroCambio, VersionBloque) ni los de Comercial cerrado,
-- que impiden un DELETE normal. Por eso se usa TRUNCATE y no DELETE.

BEGIN;

CREATE TEMP TABLE conteo_previo AS
SELECT
  (SELECT count(*) FROM "Pedido") AS pedidos,
  (SELECT count(*) FROM "Proforma") AS proformas,
  (SELECT count(*) FROM "Pago") AS pagos,
  (SELECT count(*) FROM "Usuario") AS usuarios,
  (SELECT count(*) FROM "Cliente") AS clientes,
  (SELECT count(*) FROM "Tarifa") AS tarifas,
  (SELECT count(*) FROM "TipoProducto") AS productos,
  (SELECT count(*) FROM "ConfiguracionEmpresa") AS empresa;

TRUNCATE TABLE "Pedido", "Nesting" CASCADE;

UPDATE "ContadorGlobal" SET valor = 0 WHERE clave = 'proforma_cotizacion';

DO $$
DECLARE
  previo conteo_previo%ROWTYPE;
BEGIN
  SELECT * INTO previo FROM conteo_previo;
  IF (SELECT count(*) FROM "Pedido") <> 0 OR (SELECT count(*) FROM "Pago") <> 0 OR (SELECT count(*) FROM "Proforma") <> 0 THEN
    RAISE EXCEPTION 'La limpieza no vació los pedidos, proformas o pagos';
  END IF;
  IF (SELECT count(*) FROM "Usuario") <> previo.usuarios
     OR (SELECT count(*) FROM "Cliente") <> previo.clientes
     OR (SELECT count(*) FROM "Tarifa") <> previo.tarifas
     OR (SELECT count(*) FROM "TipoProducto") <> previo.productos
     OR (SELECT count(*) FROM "ConfiguracionEmpresa") <> previo.empresa THEN
    RAISE EXCEPTION 'La limpieza alcanzó datos que debían conservarse';
  END IF;
END $$;

COMMIT;
