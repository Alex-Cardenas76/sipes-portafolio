-- Limpieza única de preparaciones LEGADO. Ya aplicada en Supabase; este archivo
-- se recuperó de supabase_migrations.schema_migrations para igualar el historial.
BEGIN;
DO $guard$
DECLARE antiguas integer; vinculadas integer;
BEGIN
  SELECT count(*) INTO antiguas FROM public."PreparacionProduccion" WHERE formato = 'LEGADO';
  SELECT count(*) INTO vinculadas FROM public."NestingParte" n
    JOIN public."PreparacionProduccionDetalle" d ON d.id = n."preparacionProduccionDetalleId"
    JOIN public."PreparacionProduccion" p ON p.id = d."preparacionProduccionId" WHERE p.formato = 'LEGADO';
  IF NOT (antiguas = 0 AND vinculadas = 0) AND (antiguas <> 4 OR vinculadas <> 2) THEN
    RAISE EXCEPTION 'Los datos cambiaron: preparaciones antiguas %, partes vinculadas %', antiguas, vinculadas;
  END IF;
END
$guard$;
DELETE FROM public."NestingParte" n USING public."PreparacionProduccionDetalle" d, public."PreparacionProduccion" p
 WHERE n."preparacionProduccionDetalleId" = d.id AND d."preparacionProduccionId" = p.id AND p.formato = 'LEGADO';
ALTER TABLE public."PreparacionProduccionDetalle" DISABLE TRIGGER trg_validar_preparacion_detalle;
DELETE FROM public."PreparacionProduccion" WHERE formato = 'LEGADO';
ALTER TABLE public."PreparacionProduccionDetalle" ENABLE TRIGGER trg_validar_preparacion_detalle;
COMMIT;
