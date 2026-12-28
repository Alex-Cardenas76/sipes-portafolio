-- Objetos añadidos por migraciones posteriores a la instalación inicial, hasta la preparación por partes.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

-- INICIO objetos añadidos por migraciones posteriores (7, 14 y 16)
-- Estos objetos nacieron en migraciones posteriores a la instalación inicial y se copian aquí
-- textualmente para que este archivo siga siendo el estado vigente. Los GRANT que esas
-- migraciones conceden a sipes_app no se declaran aquí.

-- 20261021000000 (BK1): los tres bloques de cada pedido se crean al insertarlo.
CREATE OR REPLACE FUNCTION sipes_crear_bloques_pedido()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO "BloquePedido" (id, "pedidoId", tipo) VALUES
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'DISENO'),
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'LISTA'),
    (REPLACE(gen_random_uuid()::text, '-', ''), NEW.id, 'COMERCIAL');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_crear_bloques_pedido
AFTER INSERT ON "Pedido"
FOR EACH ROW EXECUTE FUNCTION sipes_crear_bloques_pedido();

REVOKE EXECUTE ON FUNCTION sipes_crear_bloques_pedido() FROM PUBLIC;

-- 20261021000000 (BK1): avance de estado con validación de rol (R-A06, R-B02 a R-B05).
CREATE OR REPLACE FUNCTION sipes_avanzar_estado_pedido(
  p_pedido_id TEXT,
  p_nuevo_estado "EstadoPedido",
  p_usuario_id TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_estado "EstadoPedido";
  v_roles "RolUsuario"[];
BEGIN
  v_roles := CASE
    WHEN p_nuevo_estado IN ('EN_CONFIGURACION', 'EN_RECOLECCION', 'EN_REVISION', 'EN_DISENO')
      THEN ARRAY['RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado = 'COLA_PRODUCCION'
      THEN ARRAY['DISENO', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado IN ('EN_PRODUCCION', 'LISTO_PARA_ENTREGA')
      THEN ARRAY['OPERARIO_PRODUCCION', 'ADMINISTRADOR']::"RolUsuario"[]
    WHEN p_nuevo_estado = 'ENTREGADO'
      THEN ARRAY['DESPACHO', 'RECEPCIONISTA', 'ADMINISTRADOR']::"RolUsuario"[]
    ELSE NULL
  END;

  IF v_roles IS NULL THEN
    RAISE EXCEPTION 'El estado % no se alcanza mediante esta operación', p_nuevo_estado;
  END IF;
  IF NOT sipes_validar_rol(p_usuario_id, v_roles) THEN
    RAISE EXCEPTION 'Usuario no autorizado para pasar el pedido a %', p_nuevo_estado;
  END IF;

  SELECT estado INTO v_estado FROM "Pedido" WHERE id = p_pedido_id FOR UPDATE;
  IF v_estado IS NULL THEN
    RAISE EXCEPTION 'Pedido inexistente';
  END IF;

  IF p_nuevo_estado = 'ENTREGADO' THEN
    UPDATE "Pedido"
    SET estado = p_nuevo_estado, "entregadoPorId" = p_usuario_id,
        "entregadoEn" = CURRENT_TIMESTAMP, "actualizadoEn" = CURRENT_TIMESTAMP
    WHERE id = p_pedido_id;
  ELSE
    UPDATE "Pedido"
    SET estado = p_nuevo_estado, "actualizadoEn" = CURRENT_TIMESTAMP
    WHERE id = p_pedido_id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION sipes_avanzar_estado_pedido(TEXT, "EstadoPedido", TEXT) FROM PUBLIC;

-- 20261026000000: ficha del pedido y diseñadores (R-A13, R-A14).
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

-- 20261028000000: es una función de trigger y no debe poder invocarse directamente (R-L08, R-L09).
REVOKE EXECUTE ON FUNCTION sipes_validar_disenadores_pedido() FROM PUBLIC;
-- FIN objetos añadidos por migraciones posteriores

-- El rol sipes_app se crea y recibe sus permisos en las migraciones posteriores, no en este
-- archivo. Estado vigente de lo que esas migraciones aplican y este archivo no puede declarar:
--   20261022000002: REVOKE DELETE ON "Usuario", "Cliente" FROM sipes_app (R-B10, R-C16).
--   Las llaves "Pago_anulaAPagoId_key" y "Pago_anulaAPagoId_fkey" ya salen de schema.prisma.

-- El rol real de la aplicación deberá ser no propietario. Ejemplo futuro:
-- GRANT SELECT ON "VersionBloque" TO sipes_app;
-- GRANT SELECT, INSERT ON "RegistroCambio", "Pago", "DocumentoFuentePedido" TO sipes_app;
-- La aplicación no recibe INSERT directo sobre "VersionBloque"; usa sipes_cerrar_bloque.
-- GRANT EXECUTE ON FUNCTION sipes_cerrar_bloque(TEXT, "TipoBloque", "CanalCierre", TEXT, TEXT, JSONB, TEXT) TO sipes_app;
-- GRANT EXECUTE ON FUNCTION sipes_cancelar_pedido(TEXT, TEXT, TEXT) TO sipes_app;
-- GRANT EXECUTE ON FUNCTION sipes_reabrir_bloque(TEXT, "TipoBloque", TEXT, TEXT) TO sipes_app;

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
    IF EXISTS (SELECT 1 FROM "PreparacionParte" WHERE "preparacionProduccionId" = NEW.id AND "pendienteVerificacion") THEN
      RAISE EXCEPTION 'Verifique o corrija las partes heredadas de la preparación anterior antes de enviar a revisión';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM generate_series(1, COALESCE((SELECT "cantidad" FROM "RegaloAcordado" WHERE "pedidoId" = NEW."pedidoId" AND "tipo" = 'BANDEROLA'), 0)) AS banderola(numero)
      WHERE NOT EXISTS (SELECT 1 FROM "BanderolaRegalo" b WHERE b."pedidoId" = NEW."pedidoId" AND b."numero" = banderola.numero AND b."referenciaUrl" IS NOT NULL)
         OR NOT EXISTS (SELECT 1 FROM "PreparacionParte" p WHERE p."preparacionProduccionId" = NEW.id AND p."banderolaNumero" = banderola.numero)
    ) THEN
      RAISE EXCEPTION 'Cada banderola acordada requiere su referencia y su parte de preparación';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_validar_preparacion_partes_estado BEFORE INSERT OR UPDATE ON "PreparacionProduccion"
FOR EACH ROW EXECUTE FUNCTION sipes_validar_preparacion_partes_estado();
