ALTER TABLE public."PreparacionProduccion"
  ADD COLUMN "enlaceCorel" TEXT,
  ADD COLUMN "enlaceZipTiff" TEXT;

CREATE FUNCTION public.sipes_validar_enlaces_preparacion()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW."enlaceCorel", NEW."enlaceZipTiff") IS DISTINCT FROM (OLD."enlaceCorel", OLD."enlaceZipTiff")
       AND (OLD.estado NOT IN ('BORRADOR', 'OBSERVADA') OR NEW.estado NOT IN ('BORRADOR', 'OBSERVADA')) THEN
      RAISE EXCEPTION 'Los enlaces solo pueden editarse en borrador o con la preparación observada';
    END IF;
    IF NEW.estado = 'PARA_REVISION' AND OLD.estado IS DISTINCT FROM NEW.estado AND NEW."enlaceCorel" IS NULL THEN
      RAISE EXCEPTION 'Registra el enlace de CorelDRAW antes de enviar a revisión';
    END IF;
  END IF;
  IF (NEW."enlaceCorel" IS NOT NULL AND NEW."enlaceCorel" !~* '^https://[^[:space:]]+$')
     OR (NEW."enlaceZipTiff" IS NOT NULL AND NEW."enlaceZipTiff" !~* '^https://[^[:space:]]+$') THEN
    RAISE EXCEPTION 'Los enlaces de Preparación deben usar HTTPS';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_enlaces_preparacion
BEFORE INSERT OR UPDATE OF estado, "enlaceCorel", "enlaceZipTiff" ON public."PreparacionProduccion"
FOR EACH ROW EXECUTE FUNCTION public.sipes_validar_enlaces_preparacion();
