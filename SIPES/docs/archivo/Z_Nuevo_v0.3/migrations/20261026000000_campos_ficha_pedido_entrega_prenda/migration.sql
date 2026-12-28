BEGIN;

ALTER TABLE "Pedido"
  ADD COLUMN "codigoLegado" TEXT,
  ADD COLUMN "nombreProyecto" TEXT,
  ADD COLUMN "deporte" TEXT,
  ADD COLUMN "vendedorExterno" TEXT,
  ADD COLUMN "disenadorId" TEXT,
  ADD COLUMN "coDisenadorId" TEXT,
  ADD COLUMN "numeroGuia" TEXT,
  ADD COLUMN "claveEntregadaEn" TIMESTAMP(3);

ALTER TABLE "DatosEntrega" ADD COLUMN "direccion" TEXT;

ALTER TABLE "Prenda" ADD COLUMN "observaciones" TEXT;

CREATE UNIQUE INDEX "Pedido_codigoLegado_key" ON "Pedido"("codigoLegado");
CREATE INDEX "Pedido_disenadorId_idx" ON "Pedido"("disenadorId");
CREATE INDEX "Pedido_deporte_idx" ON "Pedido"("deporte");

ALTER TABLE "Pedido"
  ADD CONSTRAINT "Pedido_disenadorId_fkey" FOREIGN KEY ("disenadorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Pedido_coDisenadorId_fkey" FOREIGN KEY ("coDisenadorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Pedido"
  ADD CONSTRAINT pedido_codigo_legado_no_vacio CHECK ("codigoLegado" IS NULL OR BTRIM("codigoLegado") <> ''),
  ADD CONSTRAINT pedido_disenadores_coherentes CHECK (
    "coDisenadorId" IS NULL
    OR ("disenadorId" IS NOT NULL AND "disenadorId" <> "coDisenadorId")
  );

CREATE OR REPLACE FUNCTION sipes_validar_disenadores_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."disenadorId" IS NOT NULL
    AND NEW."disenadorId" IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD."disenadorId" END)
    AND NOT sipes_validar_rol(NEW."disenadorId", ARRAY['DISENO']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'El diseñador del pedido debe ser un usuario DISENO activo';
  END IF;
  IF NEW."coDisenadorId" IS NOT NULL
    AND NEW."coDisenadorId" IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD."coDisenadorId" END)
    AND NOT sipes_validar_rol(NEW."coDisenadorId", ARRAY['DISENO']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'El diseñador de apoyo del pedido debe ser un usuario DISENO activo';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_disenadores_pedido
BEFORE INSERT OR UPDATE OF "disenadorId", "coDisenadorId" ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_disenadores_pedido();

GRANT UPDATE (
  "nombreProyecto", "deporte", "vendedorExterno", "disenadorId", "coDisenadorId",
  "numeroGuia", "claveEntregadaEn", "codigoLegado"
) ON TABLE public."Pedido" TO sipes_app;

COMMIT;
