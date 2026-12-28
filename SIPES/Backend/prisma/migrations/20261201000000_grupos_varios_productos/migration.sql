BEGIN;

ALTER TABLE public."Grupo"
  ADD COLUMN "productosPermitidosIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public."Prenda"
  ADD CONSTRAINT "Prenda_grupoId_fkey"
  FOREIGN KEY ("grupoId") REFERENCES public."Grupo"(id)
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public."Prenda" DROP CONSTRAINT "Prenda_grupoId_tipoProductoId_fkey";

CREATE OR REPLACE FUNCTION public.sipes_preparar_prenda_desde_grupo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_grupo "Grupo"%ROWTYPE;
BEGIN
  SELECT * INTO v_grupo FROM "Grupo" WHERE id = NEW."grupoId" FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grupo inexistente para la prenda';
  END IF;

  IF cardinality(v_grupo."productosPermitidosIds") = 0 THEN
    NEW."tipoProductoId" := v_grupo."tipoProductoId";
  ELSIF NOT COALESCE(NEW."tipoProductoId" = ANY(v_grupo."productosPermitidosIds"), FALSE) THEN
    RAISE EXCEPTION 'El producto no está permitido en el grupo';
  END IF;

  NEW."politicaNumeracion" := v_grupo."politicaNumeracion";
  RETURN NEW;
END;
$$;

DROP TRIGGER trg_preparar_prenda_desde_grupo ON public."Prenda";
CREATE TRIGGER trg_preparar_prenda_desde_grupo
BEFORE INSERT OR UPDATE OF "grupoId", "tipoProductoId" ON public."Prenda"
FOR EACH ROW EXECUTE FUNCTION public.sipes_preparar_prenda_desde_grupo();

DROP TRIGGER trg_validar_diseno_prenda ON public."Prenda";
CREATE TRIGGER trg_validar_diseno_prenda
BEFORE INSERT OR UPDATE OF "disenoId", "grupoId", "esArquero", "tipoProductoId" ON public."Prenda"
FOR EACH ROW EXECUTE FUNCTION public.sipes_validar_diseno_prenda();

CREATE OR REPLACE FUNCTION public.sipes_validar_productos_permitidos_grupo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_permitidos TEXT[];
BEGIN
  v_permitidos := NEW."productosPermitidosIds";
  IF cardinality(v_permitidos) > 0 AND (
    cardinality(v_permitidos) < 2 OR
    (SELECT count(DISTINCT p.id) FROM "TipoProducto" p WHERE p.id = ANY(v_permitidos)) <> cardinality(v_permitidos)
  ) THEN
    RAISE EXCEPTION 'Selecciona al menos dos productos válidos y diferentes';
  END IF;

  IF cardinality(v_permitidos) = 0 THEN
    v_permitidos := ARRAY[NEW."tipoProductoId"];
  END IF;

  IF EXISTS (
    SELECT 1 FROM "Prenda" p
    WHERE p."grupoId" = NEW.id AND NOT (p."tipoProductoId" = ANY(v_permitidos))
  ) THEN
    RAISE EXCEPTION 'Los productos permitidos deben incluir los de las prendas registradas';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_productos_permitidos_grupo
BEFORE INSERT OR UPDATE OF "productosPermitidosIds", "tipoProductoId" ON public."Grupo"
FOR EACH ROW EXECUTE FUNCTION public.sipes_validar_productos_permitidos_grupo();

COMMIT;
