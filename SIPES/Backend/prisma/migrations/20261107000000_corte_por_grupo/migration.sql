ALTER TABLE "Grupo" ADD COLUMN "corteValorId" TEXT;

ALTER TABLE "Grupo" DISABLE TRIGGER trg_proteger_grupo;

DO $relleno$
DECLARE
  por_diseno integer := 0;
  por_defecto integer := 0;
  atributo_corte text;
  valor_recto text;
BEGIN
  WITH por_diseno_cte AS (
    SELECT p."grupoId", vcd."valorAtributoId" AS valor_id, count(*) AS prendas
    FROM "Prenda" p
    JOIN "ConfiguracionDiseno" cd ON cd."disenoId" = p."disenoId"
    JOIN "ValorConfiguracionDiseno" vcd ON vcd."configuracionDisenoId" = cd.id
    JOIN "Atributo" a ON a.id = vcd."atributoId" AND UPPER(a.codigo) = 'CORTE'
    JOIN "ValorAtributo" v ON v.id = vcd."valorAtributoId" AND v.activo
    GROUP BY p."grupoId", vcd."valorAtributoId"
  ), elegido AS (
    SELECT DISTINCT ON ("grupoId") "grupoId", valor_id
    FROM por_diseno_cte
    ORDER BY "grupoId", prendas DESC, valor_id
  )
  UPDATE "Grupo" g SET "corteValorId" = e.valor_id
  FROM elegido e
  WHERE g.id = e."grupoId" AND g."corteValorId" IS NULL;
  GET DIAGNOSTICS por_diseno = ROW_COUNT;

  IF EXISTS (SELECT 1 FROM "Grupo" WHERE "corteValorId" IS NULL) THEN
    SELECT id INTO atributo_corte FROM "Atributo" WHERE UPPER(codigo) = 'CORTE';
    IF atributo_corte IS NULL THEN
      atributo_corte := 'atr_' || md5(random()::text || clock_timestamp()::text);
      INSERT INTO "Atributo" (id, codigo, nombre, obligatorio, "criticoProduccion", orden, activo)
      VALUES (atributo_corte, 'CORTE', 'Corte', FALSE, FALSE, 0, TRUE);
    END IF;
    SELECT id INTO valor_recto FROM "ValorAtributo" WHERE "atributoId" = atributo_corte AND UPPER(codigo) = 'RECTO';
    IF valor_recto IS NULL THEN
      valor_recto := 'val_' || md5(random()::text || clock_timestamp()::text);
      INSERT INTO "ValorAtributo" (id, "atributoId", codigo, etiqueta, orden, activo)
      VALUES (valor_recto, atributo_corte, 'RECTO', 'Recto', 1, TRUE);
    ELSE
      UPDATE "ValorAtributo" SET activo = TRUE WHERE id = valor_recto AND NOT activo;
    END IF;
    UPDATE "Grupo" SET "corteValorId" = valor_recto WHERE "corteValorId" IS NULL;
    GET DIAGNOSTICS por_defecto = ROW_COUNT;
  END IF;

  RAISE NOTICE 'Corte por grupo: % grupos rellenados desde el diseño de sus prendas, % con el valor por defecto RECTO', por_diseno, por_defecto;
END
$relleno$;

ALTER TABLE "Grupo" ENABLE TRIGGER trg_proteger_grupo;

ALTER TABLE "Grupo" ALTER COLUMN "corteValorId" SET NOT NULL;

ALTER TABLE "Grupo"
 ADD CONSTRAINT "Grupo_corteValorId_fkey" FOREIGN KEY ("corteValorId") REFERENCES "ValorAtributo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "Grupo_corteValorId_idx" ON "Grupo"("corteValorId");

CREATE OR REPLACE FUNCTION sipes_validar_excepcion_prenda()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_diseno TEXT;
  v_valor_base TEXT;
  v_codigo_atributo TEXT;
BEGIN
  SELECT "disenoId" INTO v_diseno FROM "Prenda" WHERE id = NEW."prendaId";
  IF v_diseno IS NULL THEN
    RAISE EXCEPTION 'La prenda necesita un diseño antes de registrar una excepción';
  END IF;

  SELECT codigo INTO v_codigo_atributo FROM "Atributo" WHERE id = NEW."atributoId";
  IF UPPER(v_codigo_atributo) = 'COLOR' THEN
    RAISE EXCEPTION 'Los colores pertenecen a la versión del mockup, no a ExcepcionPrenda';
  END IF;

  IF UPPER(v_codigo_atributo) = 'CORTE' THEN
    SELECT g."corteValorId" INTO v_valor_base
    FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
    WHERE p.id = NEW."prendaId";
  ELSE
    SELECT vcd."valorAtributoId" INTO v_valor_base
    FROM "ConfiguracionDiseno" cd
    JOIN "ValorConfiguracionDiseno" vcd ON vcd."configuracionDisenoId" = cd.id
    WHERE cd."disenoId" = v_diseno AND vcd."atributoId" = NEW."atributoId";
  END IF;

  IF v_valor_base IS NULL THEN
    RAISE EXCEPTION 'El mockup no tiene valor base para ese atributo';
  END IF;
  IF v_valor_base = NEW."valorAtributoId" THEN
    RAISE EXCEPTION 'La excepción es redundante con la configuración del mockup';
  END IF;
  RETURN NEW;
END;
$$;
