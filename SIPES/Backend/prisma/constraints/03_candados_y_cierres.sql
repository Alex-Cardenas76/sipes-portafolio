-- Candados de Diseño y Lista, y validación de cierres.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

-- -----------------------------------------------------------------------------
-- CANDADOS DE DISEÑO Y LISTA, INCLUIDO EL BLOQUEO DESDE EN_PRODUCCION
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_proteger_datos_bloque()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  r JSONB;
  v_pedido TEXT;
  v_tipo "TipoBloque";
BEGIN
  r := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;

  IF TG_TABLE_NAME = 'Grupo' THEN
    v_pedido := r->>'pedidoId';
  ELSIF TG_TABLE_NAME = 'Participante' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Grupo" WHERE id = r->>'grupoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Prenda' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Grupo" WHERE id = r->>'grupoId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME IN ('ExcepcionPrenda', 'Personalizacion') THEN
    SELECT g."pedidoId" INTO v_pedido
    FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
    WHERE p.id = r->>'prendaId';
    v_tipo := 'LISTA';
  ELSIF TG_TABLE_NAME = 'Diseno' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ConfiguracionDiseno' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ValorConfiguracionDiseno' THEN
    SELECT d."pedidoId" INTO v_pedido
    FROM "ConfiguracionDiseno" cd JOIN "Diseno" d ON d.id = cd."disenoId"
    WHERE cd.id = r->>'configuracionDisenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoVersion' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoTipoProducto' THEN
    SELECT "pedidoId" INTO v_pedido FROM "Diseno" WHERE id = r->>'disenoId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'DisenoVersionColor' THEN
    SELECT d."pedidoId" INTO v_pedido
    FROM "DisenoVersion" dv JOIN "Diseno" d ON d.id = dv."disenoId"
    WHERE dv.id = r->>'disenoVersionId';
    v_tipo := 'DISENO';
  ELSIF TG_TABLE_NAME = 'ColorPedido' THEN
    v_pedido := r->>'pedidoId';
    v_tipo := 'DISENO';
  END IF;

  IF v_pedido IS NULL THEN
    RAISE EXCEPTION 'No se pudo resolver el pedido para proteger %', TG_TABLE_NAME;
  END IF;
  -- Todas las mutaciones del pedido toman el mismo candado que cierre/reapertura.
  -- Así una escritura que empezó antes no puede confirmar después de un snapshot.
  PERFORM 1 FROM "Pedido" WHERE id = v_pedido FOR UPDATE;
  IF sipes_pedido_bloquea_edicion(v_pedido) THEN
    RAISE EXCEPTION 'No se permiten cambios desde EN_PRODUCCION ni en estados terminales';
  END IF;
  IF TG_TABLE_NAME = 'Grupo' AND (
    sipes_bloque_cerrado(v_pedido, 'LISTA') OR sipes_bloque_cerrado(v_pedido, 'DISENO')
  ) THEN
    RAISE EXCEPTION 'Grupo protegido por cierre de Diseño o Lista';
  END IF;
  IF sipes_bloque_cerrado(v_pedido, v_tipo) THEN
    RAISE EXCEPTION 'El bloque % está cerrado', v_tipo;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

CREATE TRIGGER trg_proteger_grupo BEFORE INSERT OR UPDATE OR DELETE ON "Grupo"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_participante BEFORE INSERT OR UPDATE OR DELETE ON "Participante"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_prenda BEFORE INSERT OR UPDATE OR DELETE ON "Prenda"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_excepcion BEFORE INSERT OR UPDATE OR DELETE ON "ExcepcionPrenda"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_personalizacion BEFORE INSERT OR UPDATE OR DELETE ON "Personalizacion"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno BEFORE INSERT OR UPDATE OR DELETE ON "Diseno"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_configuracion_diseno BEFORE INSERT OR UPDATE OR DELETE ON "ConfiguracionDiseno"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_valor_configuracion BEFORE INSERT OR UPDATE OR DELETE ON "ValorConfiguracionDiseno"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno_version BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersion"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno_producto BEFORE INSERT OR UPDATE OR DELETE ON "DisenoTipoProducto"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_diseno_color BEFORE INSERT OR UPDATE OR DELETE ON "DisenoVersionColor"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();
CREATE TRIGGER trg_proteger_color_pedido BEFORE INSERT OR UPDATE OR DELETE ON "ColorPedido"
FOR EACH ROW EXECUTE FUNCTION sipes_proteger_datos_bloque();

-- -----------------------------------------------------------------------------
-- VALIDACIÓN DE CIERRES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION sipes_validar_cierre_bloque()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.estado <> 'CERRADO' OR OLD.estado = 'CERRADO' THEN
    RETURN NEW;
  END IF;

  IF NEW.tipo = 'DISENO' THEN
    IF NOT EXISTS (SELECT 1 FROM "Diseno" WHERE "pedidoId" = NEW."pedidoId" AND activo = TRUE) THEN
      RAISE EXCEPTION 'No se puede cerrar Diseño sin mockups activos';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      LEFT JOIN "DisenoVersion" dv ON dv.id = d."versionAprobadaId"
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND (dv.id IS NULL OR dv.estado <> 'APROBADO')
    ) THEN
      RAISE EXCEPTION 'Todos los mockups activos necesitan una versión visual aprobada';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND NOT EXISTS (SELECT 1 FROM "DisenoTipoProducto" dtp WHERE dtp."disenoId" = d.id)
    ) THEN
      RAISE EXCEPTION 'Todo mockup activo necesita al menos un producto compatible';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      CROSS JOIN "Atributo" a
      LEFT JOIN "ConfiguracionDiseno" cd ON cd."disenoId" = d.id
      LEFT JOIN "ValorConfiguracionDiseno" vcd
        ON vcd."configuracionDisenoId" = cd.id AND vcd."atributoId" = a.id
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND a.activo = TRUE AND a.obligatorio = TRUE AND vcd.id IS NULL
    ) THEN
      RAISE EXCEPTION 'Faltan atributos obligatorios en la configuración de un mockup';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Diseno" d
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM "DisenoVersionColor" dvc
          WHERE dvc."disenoVersionId" = d."versionAprobadaId"
        )
    ) THEN
      RAISE EXCEPTION 'Cada versión aprobada necesita al menos un color antes de cerrar Diseño';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM "Diseno" d
      JOIN "DisenoVersionColor" dvc ON dvc."disenoVersionId" = d."versionAprobadaId"
      WHERE d."pedidoId" = NEW."pedidoId" AND d.activo = TRUE
        AND (dvc."codigoHexCongelado" IS NULL OR dvc."cmykCCongelado" IS NULL
          OR dvc."cmykMCongelado" IS NULL OR dvc."cmykYCongelado" IS NULL
          OR dvc."cmykKCongelado" IS NULL)
    ) THEN
      RAISE EXCEPTION 'Cerrar Diseño exige HEX y CMYK completo en cada color utilizado';
    END IF;
  ELSIF NEW.tipo = 'LISTA' THEN
    IF NOT EXISTS (SELECT 1 FROM "Grupo" WHERE "pedidoId" = NEW."pedidoId") THEN
      RAISE EXCEPTION 'No se puede cerrar Lista sin grupos';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Participante" p
      JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId"
        AND NOT EXISTS (SELECT 1 FROM "Prenda" pr WHERE pr."participanteId" = p.id)
    ) THEN
      RAISE EXCEPTION 'Todo participante debe tener al menos una prenda';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Prenda" p JOIN "Grupo" g ON g.id = p."grupoId"
      WHERE g."pedidoId" = NEW."pedidoId"
        AND (p."tallaId" IS NULL OR NULLIF(BTRIM(p.numero), '') IS NULL
          OR NULLIF(BTRIM(p."nombreEnPrenda"), '') IS NULL OR p."disenoId" IS NULL)
    ) THEN
      RAISE EXCEPTION 'Lista contiene prendas incompletas';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "Grupo" g
      WHERE g."pedidoId" = NEW."pedidoId"
        AND g."cantidadContratada" <> (SELECT COUNT(*) FROM "Prenda" p WHERE p."grupoId" = g.id AND p."tipoPrenda" = 'VENTA')
        AND NULLIF(BTRIM(g."justificacionDiferenciaCantidad"), '') IS NULL
    ) THEN
      RAISE EXCEPTION 'La diferencia contra cantidad contratada debe corregirse o justificarse';
    END IF;
  END IF;

  IF CURRENT_SETTING('sipes.cierre_bloque_autorizado', TRUE) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'El cierre debe ejecutarse mediante sipes_cerrar_bloque o el cierre Comercial automático';
  END IF;

  IF NEW."canalCierre" = 'CLIENTE_ENLACE' THEN
    IF NEW.tipo <> 'LISTA' THEN
      RAISE EXCEPTION 'El enlace del cliente solo puede cerrar Lista';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM "EnlaceClientePedido" e
      WHERE e.id = NEW."cerradoPorEnlaceId" AND e."pedidoId" = NEW."pedidoId"
        AND e."revocadoEn" IS NULL AND e."expiraEn" > CURRENT_TIMESTAMP
    ) THEN
      RAISE EXCEPTION 'El enlace no es válido para cerrar Lista';
    END IF;
  ELSIF NEW."canalCierre" = 'RECEPCIONISTA' AND NOT sipes_validar_rol(
    NEW."cerradoPorUsuarioId", ARRAY['RECEPCIONISTA','ADMINISTRADOR']::"RolUsuario"[]
  ) THEN
    RAISE EXCEPTION 'Solo Recepción o Administración pueden cerrar manualmente';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validar_cierre_bloque
BEFORE UPDATE OF estado ON "BloquePedido"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_cierre_bloque();

CREATE OR REPLACE FUNCTION sipes_revocar_enlace_al_cerrar_lista()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.tipo = 'LISTA' AND NEW.estado = 'CERRADO' AND OLD.estado <> 'CERRADO' THEN
    UPDATE "EnlaceClientePedido"
    SET "revocadoEn" = COALESCE("revocadoEn", CURRENT_TIMESTAMP)
    WHERE "pedidoId" = NEW."pedidoId" AND "revocadoEn" IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_revocar_enlace_al_cerrar_lista
AFTER UPDATE OF estado ON "BloquePedido"
FOR EACH ROW EXECUTE FUNCTION sipes_revocar_enlace_al_cerrar_lista();

CREATE OR REPLACE FUNCTION sipes_cerrar_bloque(
  p_pedido_id TEXT,
  p_tipo "TipoBloque",
  p_canal "CanalCierre",
  p_usuario_id TEXT,
  p_enlace_id TEXT,
  p_contenido JSONB,
  p_motivo TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_bloque_id TEXT;
  v_version_id TEXT;
  v_numero INT;
  v_codigo_pedido TEXT;
  v_cerrado_en TIMESTAMP := CURRENT_TIMESTAMP;
BEGIN
  IF p_tipo NOT IN ('DISENO', 'LISTA') THEN
    RAISE EXCEPTION 'Comercial se cierra únicamente mediante su función automática';
  END IF;
  IF p_contenido IS NULL
    OR p_contenido->>'schemaVersion' <> '1.0'
    OR p_contenido->>'tipoBloque' <> p_tipo::text
    OR p_contenido #>> '{pedido,id}' <> p_pedido_id
    OR jsonb_typeof(p_contenido->'datos') IS DISTINCT FROM 'object'
    OR (p_tipo = 'DISENO' AND jsonb_typeof(p_contenido #> '{datos,disenos}') IS DISTINCT FROM 'array')
    OR (p_tipo = 'LISTA' AND jsonb_typeof(p_contenido #> '{datos,grupos}') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'El snapshot no cumple el contrato 1.0 o no corresponde al pedido y bloque';
  END IF;

  SELECT codigo INTO v_codigo_pedido FROM "Pedido"
  WHERE id = p_pedido_id FOR UPDATE;
  SELECT id INTO v_bloque_id FROM "BloquePedido"
  WHERE "pedidoId" = p_pedido_id AND tipo = p_tipo FOR UPDATE;
  IF v_bloque_id IS NULL THEN RAISE EXCEPTION 'Bloque inexistente'; END IF;
  IF sipes_bloque_cerrado(p_pedido_id, p_tipo) THEN RAISE EXCEPTION 'El bloque ya está cerrado'; END IF;

  IF p_canal = 'RECEPCIONISTA' THEN
    IF p_usuario_id IS NULL OR p_enlace_id IS NOT NULL THEN
      RAISE EXCEPTION 'El cierre interno exige exclusivamente usuario';
    END IF;
  ELSIF p_canal = 'CLIENTE_ENLACE' THEN
    IF p_tipo <> 'LISTA' OR p_usuario_id IS NOT NULL OR p_enlace_id IS NULL THEN
      RAISE EXCEPTION 'El enlace solo puede cerrar Lista y es actor exclusivo';
    END IF;
  ELSE
    RAISE EXCEPTION 'Diseño y Lista no admiten cierre SISTEMA en este alcance';
  END IF;

  IF p_tipo = 'DISENO' THEN
    IF (SELECT COUNT(*) FROM "Diseno" WHERE "pedidoId" = p_pedido_id AND activo = TRUE)
      <> jsonb_array_length(p_contenido #> '{datos,disenos}')
      OR EXISTS (
        SELECT 1 FROM "Diseno" d
        WHERE d."pedidoId" = p_pedido_id AND d.activo = TRUE
          AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(p_contenido #> '{datos,disenos}') dj
            WHERE dj->>'id' = d.id
              AND dj #>> '{versionAprobada,id}' = d."versionAprobadaId"
              AND jsonb_typeof(dj->'productosPermitidos') = 'array'
              AND jsonb_typeof(dj->'configuracion') = 'array'
              AND jsonb_typeof(dj->'colores') = 'array'
          )
      ) THEN
      RAISE EXCEPTION 'El snapshot de Diseño no cubre exactamente los mockups activos y sus versiones aprobadas';
    END IF;
  ELSE
    IF (SELECT COUNT(*) FROM "Grupo" WHERE "pedidoId" = p_pedido_id)
      <> jsonb_array_length(p_contenido #> '{datos,grupos}')
      OR EXISTS (
        SELECT 1 FROM "Grupo" g
        WHERE g."pedidoId" = p_pedido_id
          AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
            WHERE gj->>'id' = g.id AND jsonb_typeof(gj->'participantes') = 'array'
          )
      )
      OR (
        SELECT COALESCE(SUM(jsonb_array_length(gj->'participantes')), 0)
        FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
      ) <> (
        SELECT COUNT(*) FROM "Participante" p JOIN "Grupo" g ON g.id = p."grupoId"
        WHERE g."pedidoId" = p_pedido_id
      )
      OR EXISTS (
        SELECT 1 FROM "Participante" p JOIN "Grupo" g ON g.id = p."grupoId"
        WHERE g."pedidoId" = p_pedido_id
          AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
            CROSS JOIN LATERAL jsonb_array_elements(gj->'participantes') pj
            WHERE gj->>'id' = g.id AND pj->>'id' = p.id
              AND jsonb_typeof(pj->'prendas') = 'array'
          )
      )
      OR (
        SELECT COALESCE(SUM(jsonb_array_length(pj->'prendas')), 0)
        FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
        CROSS JOIN LATERAL jsonb_array_elements(gj->'participantes') pj
      ) <> (
        SELECT COUNT(*) FROM "Prenda" pr JOIN "Grupo" g ON g.id = pr."grupoId"
        WHERE g."pedidoId" = p_pedido_id
      )
      OR EXISTS (
        SELECT 1
        FROM "Prenda" pr JOIN "Grupo" g ON g.id = pr."grupoId"
        WHERE g."pedidoId" = p_pedido_id
          AND NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(p_contenido #> '{datos,grupos}') gj
            CROSS JOIN LATERAL jsonb_array_elements(gj->'participantes') pj
            CROSS JOIN LATERAL jsonb_array_elements(pj->'prendas') prj
            WHERE gj->>'id' = g.id AND pj->>'id' = pr."participanteId" AND prj->>'id' = pr.id
          )
      ) THEN
      RAISE EXCEPTION 'El snapshot de Lista no cubre exactamente grupos, participantes y prendas actuales';
    END IF;
  END IF;

  -- La función controla la cabecera para que actor y tiempo coincidan exactamente
  -- con el cierre persistido; el servicio solo aporta los datos ordenados del bloque.
  p_contenido := jsonb_build_object(
    'schemaVersion', '1.0',
    'tipoBloque', p_tipo,
    'pedido', jsonb_build_object('id', p_pedido_id, 'codigo', v_codigo_pedido),
    'cerradoEn', to_char(v_cerrado_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'cierre', jsonb_build_object(
      'canal', p_canal,
      'usuarioId', p_usuario_id,
      'enlaceId', p_enlace_id,
      'motivo', NULLIF(BTRIM(p_motivo), '')
    ),
    'datos', p_contenido->'datos'
  );

  SELECT COALESCE(MAX(numero), 0) + 1 INTO v_numero
  FROM "VersionBloque" WHERE "bloqueId" = v_bloque_id;
  v_version_id := REPLACE(gen_random_uuid()::text, '-', '');

  PERFORM SET_CONFIG('sipes.cierre_bloque_autorizado', '1', TRUE);
  IF p_tipo = 'DISENO' THEN
    UPDATE "DisenoVersion" dv
    SET "congeladaEn" = CURRENT_TIMESTAMP
    FROM "Diseno" d
    WHERE d.id = dv."disenoId" AND d."pedidoId" = p_pedido_id
      AND d.activo = TRUE AND d."versionAprobadaId" = dv.id AND dv."congeladaEn" IS NULL;
  END IF;

  UPDATE "BloquePedido"
  SET estado = 'CERRADO', "canalCierre" = p_canal,
      "cerradoPorUsuarioId" = p_usuario_id, "cerradoPorEnlaceId" = p_enlace_id,
      "cerradoEn" = v_cerrado_en
  WHERE id = v_bloque_id;

  INSERT INTO "VersionBloque" (
    id, "bloqueId", numero, contenido, "hashContenido", "canalCierre",
    "cerradoPorUsuarioId", "cerradoPorEnlaceId", "cerradoEn", "motivoCierre"
  ) VALUES (
    v_version_id, v_bloque_id, v_numero, p_contenido,
    ENCODE(DIGEST(p_contenido::text, 'sha256'), 'hex'), p_canal,
    p_usuario_id, p_enlace_id, v_cerrado_en, NULLIF(BTRIM(p_motivo), '')
  );
  RETURN v_version_id;
END;
$$;
