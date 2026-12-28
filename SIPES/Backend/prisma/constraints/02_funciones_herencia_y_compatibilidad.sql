-- Funciones auxiliares, herencia inmutable de producto y compatibilidad de diseño, excepciones y personalizaciones.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

-- -----------------------------------------------------------------------------
-- FUNCIONES AUXILIARES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_bloque_cerrado(p_pedido_id TEXT, p_tipo "TipoBloque")
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "BloquePedido"
    WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo AND estado = 'CERRADO'
  );
$$;

CREATE OR REPLACE FUNCTION sipes_es_version_vigente_bloque(
  p_pedido_id TEXT, p_tipo "TipoBloque", p_version_id TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM "VersionBloque" vb
    JOIN "BloquePedido" b ON b.id = vb."bloqueId"
    WHERE vb.id = p_version_id
      AND b."pedidoId" = p_pedido_id
      AND b.tipo = p_tipo
      AND b.estado = 'CERRADO'
      AND vb.numero = (
        SELECT MAX(vb2.numero) FROM "VersionBloque" vb2 WHERE vb2."bloqueId" = b.id
      )
  );
$$;

CREATE OR REPLACE FUNCTION sipes_pedido_bloquea_edicion(p_pedido_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE((
    SELECT estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO')
    FROM "Pedido" WHERE id = p_pedido_id
  ), TRUE);
$$;

CREATE OR REPLACE FUNCTION sipes_validar_rol(p_usuario_id TEXT, p_roles "RolUsuario"[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "Usuario"
    WHERE id = p_usuario_id AND activo = TRUE AND rol = ANY(p_roles)
  );
$$;

-- -----------------------------------------------------------------------------
-- HERENCIA INMUTABLE DE PRODUCTO Y POLÍTICA DEL GRUPO
-- -----------------------------------------------------------------------------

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

CREATE TRIGGER trg_preparar_prenda_desde_grupo
BEFORE INSERT OR UPDATE OF "grupoId", "tipoProductoId" ON public."Prenda"
FOR EACH ROW EXECUTE FUNCTION public.sipes_preparar_prenda_desde_grupo();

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

CREATE OR REPLACE FUNCTION sipes_grupo_tipo_inmutable_y_sync_politica()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."tipoProductoId" IS DISTINCT FROM OLD."tipoProductoId" THEN
    RAISE EXCEPTION 'Grupo.tipoProductoId es inmutable; cree otro grupo';
  END IF;

  IF NEW."politicaNumeracion" IS DISTINCT FROM OLD."politicaNumeracion" THEN
    UPDATE "Prenda"
    SET "politicaNumeracion" = NEW."politicaNumeracion"
    WHERE "grupoId" = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_grupo_tipo_inmutable_y_sync_politica
BEFORE UPDATE ON "Grupo"
FOR EACH ROW EXECUTE FUNCTION sipes_grupo_tipo_inmutable_y_sync_politica();

-- -----------------------------------------------------------------------------
-- COMPATIBILIDAD DE DISEÑO, EXCEPCIONES Y PERSONALIZACIONES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_validar_diseno_prenda()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido_grupo TEXT;
  v_pedido_diseno TEXT;
  v_tipo_jugador "TipoJugador";
BEGIN
  IF NEW."disenoId" IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT "pedidoId" INTO v_pedido_grupo FROM "Grupo" WHERE id = NEW."grupoId";
  SELECT "pedidoId", "tipoJugador" INTO v_pedido_diseno, v_tipo_jugador
  FROM "Diseno" WHERE id = NEW."disenoId" AND activo = TRUE;

  IF v_pedido_diseno IS NULL OR v_pedido_diseno <> v_pedido_grupo THEN
    RAISE EXCEPTION 'El diseño no pertenece al pedido de la prenda';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM "DisenoTipoProducto"
    WHERE "disenoId" = NEW."disenoId" AND "tipoProductoId" = NEW."tipoProductoId"
  ) THEN
    RAISE EXCEPTION 'El diseño no admite el producto del grupo';
  END IF;

  IF NEW."esArquero" <> (v_tipo_jugador = 'ARQUERO') THEN
    RAISE EXCEPTION 'El tipo jugador/arquero de la prenda y el diseño no coincide';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_diseno_prenda
BEFORE INSERT OR UPDATE OF "disenoId", "grupoId", "esArquero", "tipoProductoId" ON "Prenda"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_diseno_prenda();

CREATE OR REPLACE FUNCTION sipes_validar_version_aprobada_diseno()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW."versionAprobadaId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "DisenoVersion"
    WHERE id = NEW."versionAprobadaId" AND "disenoId" = NEW.id AND estado = 'APROBADO'
  ) THEN
    RAISE EXCEPTION 'La versión aprobada debe pertenecer al diseño y estar APROBADA';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_version_aprobada_diseno
BEFORE INSERT OR UPDATE OF "versionAprobadaId" ON "Diseno"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_version_aprobada_diseno();

CREATE OR REPLACE FUNCTION sipes_validar_color_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido_version TEXT;
  v_pedido_color TEXT;
  v_version_congelada TIMESTAMP;
  v_color "ColorPedido"%ROWTYPE;
BEGIN
  SELECT d."pedidoId", dv."congeladaEn" INTO v_pedido_version, v_version_congelada
  FROM "DisenoVersion" dv JOIN "Diseno" d ON d.id = dv."disenoId"
  WHERE dv.id = NEW."disenoVersionId";

  SELECT * INTO v_color FROM "ColorPedido" WHERE id = NEW."colorPedidoId";
  v_pedido_color := v_color."pedidoId";
  IF v_pedido_version IS NULL OR v_pedido_color IS NULL OR v_pedido_version <> v_pedido_color THEN
    RAISE EXCEPTION 'El color y la versión deben pertenecer al mismo pedido';
  END IF;
  IF v_version_congelada IS NOT NULL THEN
    RAISE EXCEPTION 'Los colores de una versión congelada son inmutables';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW."nombreCongelado" := COALESCE(NULLIF(BTRIM(NEW."nombreCongelado"), ''), v_color.nombre);
    NEW."codigoHexCongelado" := COALESCE(NEW."codigoHexCongelado", v_color."codigoHex");
    NEW."referenciaFisicaCongelada" := COALESCE(
      NEW."referenciaFisicaCongelada", v_color."referenciaFisica"
    );
    NEW."cmykCCongelado" := COALESCE(NEW."cmykCCongelado", v_color."cmykC");
    NEW."cmykMCongelado" := COALESCE(NEW."cmykMCongelado", v_color."cmykM");
    NEW."cmykYCongelado" := COALESCE(NEW."cmykYCongelado", v_color."cmykY");
    NEW."cmykKCongelado" := COALESCE(NEW."cmykKCongelado", v_color."cmykK");
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_color_version
BEFORE INSERT OR UPDATE ON "DisenoVersionColor"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_color_version();

CREATE OR REPLACE FUNCTION sipes_proteger_version_visual()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_transicion_valida BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'BORRADOR' OR NEW."congeladaEn" IS NOT NULL THEN
      RAISE EXCEPTION 'Una versión visual debe crearse en BORRADOR';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD."congeladaEn" IS NOT NULL OR OLD.estado <> 'BORRADOR' THEN
      RAISE EXCEPTION 'Una versión propuesta, resuelta o congelada no se elimina';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD."congeladaEn" IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Una versión incluida en un cierre de Diseño es inmutable';
  END IF;
  IF NEW."disenoId" IS DISTINCT FROM OLD."disenoId"
    OR NEW.numero IS DISTINCT FROM OLD.numero
    OR NEW."creadoPorId" IS DISTINCT FROM OLD."creadoPorId"
    OR NEW."creadoEn" IS DISTINCT FROM OLD."creadoEn" THEN
    RAISE EXCEPTION 'La identidad y autoría de una versión visual son inmutables';
  END IF;
  IF OLD.estado <> 'BORRADOR' AND NEW."imagenUrl" IS DISTINCT FROM OLD."imagenUrl" THEN
    RAISE EXCEPTION 'La imagen no cambia después de proponer la versión; cree otra versión';
  END IF;
  IF NEW.estado = OLD.estado THEN
    IF NEW."congeladaEn" IS DISTINCT FROM OLD."congeladaEn" THEN
      IF OLD.estado <> 'APROBADO'
        OR OLD."congeladaEn" IS NOT NULL
        OR NEW."congeladaEn" IS NULL
        OR CURRENT_SETTING('sipes.cierre_bloque_autorizado', TRUE) IS DISTINCT FROM '1' THEN
        RAISE EXCEPTION 'Solo el cierre autorizado de Diseño puede congelar una versión aprobada';
      END IF;
      IF (to_jsonb(NEW) - 'congeladaEn') IS DISTINCT FROM (to_jsonb(OLD) - 'congeladaEn') THEN
        RAISE EXCEPTION 'Congelar una versión no admite otros cambios simultáneos';
      END IF;
    ELSIF OLD.estado <> 'BORRADOR' AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Una versión propuesta o resuelta no se edita; cree otra versión';
    END IF;
    RETURN NEW;
  END IF;

  v_transicion_valida := CASE
    WHEN OLD.estado = 'BORRADOR' AND NEW.estado = 'PROPUESTO' THEN TRUE
    WHEN OLD.estado = 'PROPUESTO' AND NEW.estado IN ('APROBADO', 'RECHAZADO') THEN TRUE
    ELSE FALSE
  END;
  IF NOT v_transicion_valida THEN
    RAISE EXCEPTION 'Transición de versión visual no permitida: % -> %', OLD.estado, NEW.estado;
  END IF;
  IF NEW."congeladaEn" IS DISTINCT FROM OLD."congeladaEn" THEN
    RAISE EXCEPTION 'La transición visual no puede congelar la versión';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_proteger_version_visual
BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersion"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_version_visual();

CREATE OR REPLACE FUNCTION sipes_proteger_color_version_congelada()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_version_id TEXT;
BEGIN
  v_version_id := CASE WHEN TG_OP = 'DELETE' THEN OLD."disenoVersionId" ELSE NEW."disenoVersionId" END;
  IF EXISTS (SELECT 1 FROM "DisenoVersion" WHERE id = v_version_id AND "congeladaEn" IS NOT NULL) THEN
    RAISE EXCEPTION 'La paleta de una versión congelada es inmutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_proteger_color_version_congelada
BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersionColor"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_color_version_congelada();

CREATE OR REPLACE FUNCTION sipes_copiar_paleta_version_anterior()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_version_anterior TEXT;
BEGIN
  SELECT id INTO v_version_anterior
  FROM "DisenoVersion"
  WHERE "disenoId" = NEW."disenoId" AND numero < NEW.numero
  ORDER BY numero DESC LIMIT 1;
  IF v_version_anterior IS NULL THEN RETURN NEW; END IF;

  INSERT INTO "DisenoVersionColor" (
    id, "disenoVersionId", "colorPedidoId", "nombreCongelado", "codigoHexCongelado",
    "referenciaFisicaCongelada", "cmykCCongelado", "cmykMCongelado",
    "cmykYCongelado", "cmykKCongelado", rol, "rolDetalle", orden
  )
  SELECT REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, "colorPedidoId", "nombreCongelado",
    "codigoHexCongelado", "referenciaFisicaCongelada", "cmykCCongelado", "cmykMCongelado",
    "cmykYCongelado", "cmykKCongelado", rol, "rolDetalle", orden
  FROM "DisenoVersionColor" WHERE "disenoVersionId" = v_version_anterior;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_copiar_paleta_version_anterior
AFTER INSERT ON "DisenoVersion"
FOR EACH ROW EXECUTE FUNCTION sipes_copiar_paleta_version_anterior();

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

CREATE TRIGGER trg_validar_excepcion_prenda
BEFORE INSERT OR UPDATE ON "ExcepcionPrenda"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_excepcion_prenda();

CREATE OR REPLACE FUNCTION sipes_validar_ubicacion_personalizacion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "Prenda" p
    JOIN "UbicacionTipoProducto" utp ON utp."tipoProductoId" = p."tipoProductoId"
    WHERE p.id = NEW."prendaId" AND utp."ubicacionId" = NEW."ubicacionId"
  ) THEN
    RAISE EXCEPTION 'La ubicación no es compatible con el producto de la prenda';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_ubicacion_personalizacion
BEFORE INSERT OR UPDATE ON "Personalizacion"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_ubicacion_personalizacion();
