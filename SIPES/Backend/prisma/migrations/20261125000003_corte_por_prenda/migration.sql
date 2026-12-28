ALTER TABLE public."Grupo" ALTER COLUMN "corteValorId" DROP NOT NULL;
ALTER TABLE public."Prenda" ADD COLUMN "corteValorId" TEXT,
  ADD CONSTRAINT "Prenda_corteValorId_fkey" FOREIGN KEY ("corteValorId")
  REFERENCES public."ValorAtributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION public.sipes_validar_corte_individual()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW."corteValorId" IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM "Grupo" g WHERE g.id=NEW."grupoId" AND g."corteValorId" IS NOT NULL) THEN
      RAISE EXCEPTION 'La prenda hereda el corte común del grupo';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "ValorAtributo" v JOIN "Atributo" a ON a.id=v."atributoId"
      WHERE v.id=NEW."corteValorId" AND a.codigo='CORTE'
    ) THEN
      RAISE EXCEPTION 'El corte no pertenece al catálogo de cortes';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_corte_individual BEFORE INSERT OR UPDATE OF "corteValorId", "grupoId"
ON public."Prenda" FOR EACH ROW EXECUTE FUNCTION public.sipes_validar_corte_individual();

CREATE FUNCTION public.sipes_actualizar_cortes_del_grupo()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW."corteValorId" IS NOT DISTINCT FROM OLD."corteValorId" THEN RETURN NEW; END IF;
  IF NEW."corteValorId" IS NULL THEN
    UPDATE "Prenda" p SET "corteValorId"=COALESCE((
      SELECT e."valorAtributoId" FROM "ExcepcionPrenda" e JOIN "Atributo" a ON a.id=e."atributoId"
      WHERE e."prendaId"=p.id AND a.codigo='CORTE'
    ), OLD."corteValorId")
    WHERE p."grupoId"=NEW.id;
  ELSE
    UPDATE "Prenda" SET "corteValorId"=NULL WHERE "grupoId"=NEW.id AND "corteValorId" IS NOT NULL;
  END IF;
  DELETE FROM "ExcepcionPrenda" e USING "Prenda" p, "Atributo" a
  WHERE p.id=e."prendaId" AND p."grupoId"=NEW.id AND a.id=e."atributoId" AND a.codigo='CORTE';
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_actualizar_cortes_del_grupo AFTER UPDATE OF "corteValorId"
ON public."Grupo" FOR EACH ROW EXECUTE FUNCTION public.sipes_actualizar_cortes_del_grupo();

CREATE FUNCTION public.sipes_exigir_cortes_para_cierre()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.tipo='LISTA' AND NEW.estado='CERRADO' AND OLD.estado IS DISTINCT FROM NEW.estado AND EXISTS (
    SELECT 1 FROM "Prenda" p JOIN "Grupo" g ON g.id=p."grupoId"
    LEFT JOIN "ValorAtributo" v ON v.id=p."corteValorId"
    WHERE g."pedidoId"=NEW."pedidoId" AND g."corteValorId" IS NULL
      AND (v.id IS NULL OR NOT v.activo)
  ) THEN RAISE EXCEPTION 'Cada prenda del grupo Por prenda necesita un corte válido antes de cerrar Lista';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_exigir_cortes_para_cierre BEFORE UPDATE OF estado
ON public."BloquePedido" FOR EACH ROW EXECUTE FUNCTION public.sipes_exigir_cortes_para_cierre();
