ALTER TYPE "TipoNotificacion" ADD VALUE IF NOT EXISTS 'PRODUCCION_FINALIZADA';
ALTER TABLE "DatosEntrega" ADD COLUMN "distrito" TEXT;
ALTER TABLE "DatosEntrega" ADD CONSTRAINT datos_entrega_distrito_coherente CHECK (modalidad <> 'RECOJO_EN_LOCAL' OR distrito IS NULL);
DO $migration$
DECLARE definicion TEXT;
BEGIN
  SELECT pg_get_functiondef('public.sipes_intentar_cierre_comercial(text)'::regprocedure) INTO definicion;
  IF position($buscar$'ciudad', v_entrega.ciudad,$buscar$ IN definicion) = 0 THEN
    RAISE EXCEPTION 'No se encontró el formato esperado del cierre comercial';
  END IF;
  definicion := replace(definicion, $buscar$'ciudad', v_entrega.ciudad,$buscar$, $nuevo$'ciudad', v_entrega.ciudad, 'distrito', v_entrega.distrito,$nuevo$);
  EXECUTE definicion;
END;
$migration$;
