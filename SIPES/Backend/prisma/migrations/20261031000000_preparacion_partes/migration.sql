ALTER TABLE "PreparacionProduccion" ADD COLUMN "formato" TEXT NOT NULL DEFAULT 'LEGADO';
CREATE TABLE "PreparacionParte" (
 "id" TEXT NOT NULL PRIMARY KEY, "preparacionProduccionId" TEXT NOT NULL,
 "numero" INTEGER NOT NULL, "tipo" TEXT NOT NULL, "telaValorId" TEXT,
 "anchoCm" INTEGER NOT NULL, "largoCm" INTEGER NOT NULL, "imagenPreviewUrl" TEXT,
 CONSTRAINT "parte_medidas_validas" CHECK ("numero" > 0 AND "anchoCm" > 0 AND "largoCm" > 0),
 CONSTRAINT "parte_tipo_valido" CHECK (("tipo" = 'TELA' AND "telaValorId" IS NOT NULL) OR ("tipo" = 'RIB' AND "telaValorId" IS NULL))
);
ALTER TABLE "NestingParte" ALTER COLUMN "preparacionProduccionDetalleId" DROP NOT NULL;
ALTER TABLE "NestingParte" ADD COLUMN "preparacionParteId" TEXT;
CREATE UNIQUE INDEX "NestingParte_preparacionParteId_key" ON "NestingParte"("preparacionParteId");
ALTER TABLE "NestingParte" ADD CONSTRAINT "NestingParte_preparacionParteId_fkey" FOREIGN KEY ("preparacionParteId") REFERENCES "PreparacionParte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "NestingParte" ADD CONSTRAINT "nesting_parte_una_fuente" CHECK (("preparacionParteId" IS NULL) <> ("preparacionProduccionDetalleId" IS NULL));
CREATE UNIQUE INDEX "PreparacionParte_preparacionProduccionId_numero_key" ON "PreparacionParte"("preparacionProduccionId", "numero");
CREATE INDEX "PreparacionParte_telaValorId_idx" ON "PreparacionParte"("telaValorId");
ALTER TABLE "PreparacionParte" ADD CONSTRAINT "PreparacionParte_preparacionProduccionId_fkey" FOREIGN KEY ("preparacionProduccionId") REFERENCES "PreparacionProduccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PreparacionParte" ADD CONSTRAINT "PreparacionParte_telaValorId_fkey" FOREIGN KEY ("telaValorId") REFERENCES "ValorAtributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PreparacionProduccion" ADD CONSTRAINT "preparacion_formato_valido" CHECK ("formato" IN ('LEGADO', 'PARTES'));

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_parte() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_estado "EstadoPreparacionProduccion"; v_formato TEXT; v_estado_pedido "EstadoPedido";
BEGIN
  SELECT pp.estado, pp.formato, p.estado INTO v_estado, v_formato, v_estado_pedido
  FROM "PreparacionProduccion" pp JOIN "Pedido" p ON p.id = pp."pedidoId"
  WHERE pp.id = CASE WHEN TG_OP = 'DELETE' THEN OLD."preparacionProduccionId" ELSE NEW."preparacionProduccionId" END FOR UPDATE OF pp;
  IF v_formato <> 'PARTES' OR v_estado NOT IN ('BORRADOR', 'OBSERVADA') OR v_estado_pedido <> 'EN_DISENO' THEN
    RAISE EXCEPTION 'Las partes solo se editan en EN_DISENO y con preparación en BORRADOR u OBSERVADA';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.tipo = 'TELA' AND NOT EXISTS (
    SELECT 1 FROM "ValorAtributo" va JOIN "Atributo" a ON a.id = va."atributoId"
    WHERE va.id = NEW."telaValorId" AND UPPER(a.codigo) IN ('TELA', 'TELA_SHORT')
  ) THEN RAISE EXCEPTION 'La parte debe usar una tela del catálogo'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_validar_preparacion_parte BEFORE INSERT OR UPDATE OR DELETE ON "PreparacionParte"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_preparacion_parte();

CREATE OR REPLACE FUNCTION sipes_validar_preparacion_partes_estado() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.formato = 'PARTES' AND NEW.estado IN ('PARA_REVISION', 'APROBADA') AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM NEW.estado) THEN
    IF NOT EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND tipo = 'TELA') THEN
      RAISE EXCEPTION 'La preparación requiere al menos una parte de tela';
    END IF;
    IF EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND "imagenPreviewUrl" IS NULL) THEN
      RAISE EXCEPTION 'Cada parte requiere vista previa antes de enviar a revisión';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_validar_preparacion_partes_estado BEFORE INSERT OR UPDATE ON "PreparacionProduccion"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_preparacion_partes_estado();
CREATE OR REPLACE FUNCTION sipes_validar_preparacion_produccion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_pagado NUMERIC(10,2);
  v_adelanto NUMERIC(10,2);
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  SELECT estado INTO v_estado FROM "Pedido" WHERE id = NEW."pedidoId";

  IF TG_OP = 'UPDATE' AND NEW.estado = 'INVALIDADA'
    AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) = '1' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND v_estado <> 'EN_DISENO' THEN
    RAISE EXCEPTION 'La preparación solo se crea durante EN_DISENO';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.estado <> 'BORRADOR' THEN
    RAISE EXCEPTION 'La preparación debe crearse en BORRADOR';
  END IF;
  IF v_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO') THEN
    RAISE EXCEPTION 'La preparación no se modifica desde Producción ni en estados terminales';
  END IF;
  IF v_estado = 'COLA_PRODUCCION'
    AND NOT (TG_OP = 'UPDATE' AND NEW.estado = 'INVALIDADA'
      AND CURRENT_SETTING('sipes.reapertura_autorizada', TRUE) = '1') THEN
    RAISE EXCEPTION 'Para corregir una preparación debe volver el pedido a EN_DISENO';
  END IF;

  IF NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'DISENO', NEW."versionBloqueDisenoId")
    OR NOT sipes_es_version_vigente_bloque(NEW."pedidoId", 'LISTA', NEW."versionBloqueListaId") THEN
    RAISE EXCEPTION 'La preparación debe consumir los cierres vigentes de Diseño y Lista';
  END IF;

  SELECT "montoAdelantoRequerido" INTO v_adelanto FROM "Proforma"
  WHERE "pedidoId" = NEW."pedidoId" AND estado = 'FIRMADA'
    AND "versionBloqueDisenoId" = NEW."versionBloqueDisenoId"
    AND "versionBloqueListaId" = NEW."versionBloqueListaId";
  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM "Pago" WHERE "pedidoId" = NEW."pedidoId";
  IF v_adelanto IS NULL OR v_pagado < v_adelanto THEN
    RAISE EXCEPTION 'La preparación exige proforma vigente firmada y adelanto completo';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW."pedidoId" IS DISTINCT FROM OLD."pedidoId"
      OR NEW.numero IS DISTINCT FROM OLD.numero
      OR NEW."versionBloqueDisenoId" IS DISTINCT FROM OLD."versionBloqueDisenoId"
      OR NEW."versionBloqueListaId" IS DISTINCT FROM OLD."versionBloqueListaId"
      OR NEW."creadoPorId" IS DISTINCT FROM OLD."creadoPorId"
      OR NEW.formato IS DISTINCT FROM OLD.formato THEN
      RAISE EXCEPTION 'La identidad y fuentes de una preparación son inmutables';
    END IF;
    IF NEW.estado <> OLD.estado THEN
      v_transicion_valida := CASE
        WHEN OLD.estado = 'BORRADOR' AND NEW.estado = 'PARA_REVISION' THEN TRUE
        WHEN OLD.estado = 'PARA_REVISION' AND NEW.estado IN ('OBSERVADA', 'APROBADA') THEN TRUE
        WHEN OLD.estado = 'OBSERVADA' AND NEW.estado = 'PARA_REVISION' THEN TRUE
        ELSE FALSE
      END;
      IF NOT v_transicion_valida THEN
        RAISE EXCEPTION 'Transición de preparación no permitida: % -> %', OLD.estado, NEW.estado;
      END IF;
    END IF;
  END IF;

  IF NOT sipes_validar_rol(NEW."creadoPorId", ARRAY['DISENO','ADMINISTRADOR']::"RolUsuario"[]) THEN
    RAISE EXCEPTION 'Solo Diseño o Administración pueden crear una preparación';
  END IF;
  IF NEW.estado = 'PARA_REVISION' AND NOT sipes_validar_rol(
    NEW."enviadoPorId", ARRAY['DISENO','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'El envío a revisión requiere un actor de Diseño';
  END IF;
  IF NEW.estado IN ('OBSERVADA', 'APROBADA') AND NOT sipes_validar_rol(
    NEW."revisadoPorId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'La revisión de la preparación corresponde a Recepción';
  END IF;
  IF NEW.estado = 'APROBADA' AND NEW.formato = 'LEGADO' THEN
    IF NOT EXISTS (
      SELECT 1 FROM "PreparacionProduccionDetalle"
      WHERE "preparacionProduccionId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'La preparación aprobada necesita al menos un detalle por diseño';
    END IF;
    IF EXISTS (
      SELECT DISTINCT p."disenoId"
      FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId" AND p."disenoId" IS NOT NULL
      EXCEPT
      SELECT d."disenoId" FROM "PreparacionProduccionDetalle" d
      WHERE d."preparacionProduccionId" = NEW.id
    ) THEN
      RAISE EXCEPTION 'Falta detalle técnico para un diseño usado por las prendas';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION sipes_validar_nesting_parte()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_pedido_preparacion TEXT;
  v_tela_preparacion TEXT;
  v_tela_nesting TEXT;
  v_ancho_nesting INT;
  v_ancho_parte INT;
  v_largo_parte INT;
BEGIN
  IF NEW."preparacionParteId" IS NOT NULL THEN
    SELECT pp."pedidoId", parte."telaValorId", parte."anchoCm", parte."largoCm"
      INTO v_pedido_preparacion, v_tela_preparacion, v_ancho_parte, v_largo_parte
    FROM "PreparacionParte" parte JOIN "PreparacionProduccion" pp ON pp.id = parte."preparacionProduccionId"
    WHERE parte.id = NEW."preparacionParteId" AND pp.estado = 'APROBADA' AND parte.tipo = 'TELA';
    IF NEW."anchoCm" IS DISTINCT FROM v_ancho_parte OR NEW."largoCm" IS DISTINCT FROM v_largo_parte OR NEW."esRib" THEN
      RAISE EXCEPTION 'El nesting debe usar las medidas aprobadas de la parte TIF';
    END IF;
  ELSE
    SELECT pp."pedidoId", ppd."telaValorId" INTO v_pedido_preparacion, v_tela_preparacion
    FROM "PreparacionProduccionDetalle" ppd JOIN "PreparacionProduccion" pp ON pp.id = ppd."preparacionProduccionId"
    WHERE ppd.id = NEW."preparacionProduccionDetalleId" AND pp.estado = 'APROBADA';
  END IF;
  SELECT "telaId", "anchoImpresionCm" INTO v_tela_nesting, v_ancho_nesting FROM "Nesting" WHERE id = NEW."nestingId";
  IF v_pedido_preparacion IS NULL OR v_pedido_preparacion <> NEW."pedidoId" THEN
    RAISE EXCEPTION 'La parte debe usar una preparación aprobada del mismo pedido';
  END IF;
  IF v_tela_preparacion IS DISTINCT FROM v_tela_nesting THEN RAISE EXCEPTION 'La tela de la preparación y del nesting no coincide'; END IF;
  IF NEW."anchoCm" > v_ancho_nesting THEN RAISE EXCEPTION 'La parte excede el ancho del nesting'; END IF;
  RETURN NEW;
END;
$$;

