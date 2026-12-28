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
