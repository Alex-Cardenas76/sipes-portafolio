-- Extensión, CHECK básicos e índices parciales.
-- Parte de 01_constraints.sql (ver ese archivo para el orden); no se ejecuta suelta.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- CHECKS BÁSICOS
-- -----------------------------------------------------------------------------

ALTER TABLE "Pedido"
  ADD CONSTRAINT pedido_fecha_compromiso_valida
  CHECK ("fechaCompromiso" IS NULL OR "fechaCompromiso" > "fechaPedido"),
  ADD CONSTRAINT pedido_cancelacion_coherente
  CHECK (
    (estado = 'CANCELADO' AND "canceladoPorId" IS NOT NULL AND "canceladoEn" IS NOT NULL
      AND NULLIF(BTRIM("motivoCancelacion"), '') IS NOT NULL)
    OR
    (estado <> 'CANCELADO' AND "canceladoPorId" IS NULL AND "canceladoEn" IS NULL
      AND "motivoCancelacion" IS NULL)
  ),
  ADD CONSTRAINT pedido_entrega_coherente
  CHECK (
    (estado = 'ENTREGADO' AND "entregadoPorId" IS NOT NULL AND "entregadoEn" IS NOT NULL)
    OR
    (estado <> 'ENTREGADO' AND "entregadoPorId" IS NULL AND "entregadoEn" IS NULL)
  );

ALTER TABLE "Grupo"
  ADD CONSTRAINT grupo_cantidad_contratada_positiva CHECK ("cantidadContratada" > 0);

-- Modelo objetivo de Cliente/ClienteContacto; no altera el backend actual.
ALTER TABLE "Cliente"
  ADD CONSTRAINT cliente_nombre_no_vacio CHECK (
    NULLIF(BTRIM("nombreFacturacion"), '') IS NOT NULL
  ),
  ADD CONSTRAINT cliente_tipo_documento_valido CHECK (
    ("tipo" = 'PARTICULAR' AND "tipoDocumento" = 'DNI')
    OR ("tipo" IN ('EMPRESA', 'COLEGIO') AND "tipoDocumento" = 'RUC')
    OR ("tipo" = 'CLUB' AND "tipoDocumento" = 'RUC')
    OR ("tipo" = 'PROMOCION' AND "tipoDocumento" IN ('DNI', 'RUC'))
  ),
  ADD CONSTRAINT cliente_numero_documento_valido CHECK (
    ("tipoDocumento" = 'DNI' AND "numeroDocumento" ~ '^\d{8}$')
    OR ("tipoDocumento" = 'RUC' AND "numeroDocumento" ~ '^\d{11}$')
  ),
  ADD CONSTRAINT cliente_nombre_comercial_solo_ruc CHECK (
    "nombreComercial" IS NULL OR "tipoDocumento" = 'RUC'
  );

ALTER TABLE "ClienteContacto"
  ADD CONSTRAINT cliente_contacto_nombre_no_vacio CHECK (
    NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL
  ),
  ADD CONSTRAINT cliente_contacto_telefono_o_correo CHECK (
    (NULLIF(BTRIM(COALESCE("telefono", '')), '') IS NOT NULL)
    OR (NULLIF(BTRIM(COALESCE("email", '')), '') IS NOT NULL)
  ),
  ADD CONSTRAINT cliente_contacto_documento_par CHECK (
    ("tipoDocumento" IS NULL AND "numeroDocumento" IS NULL)
    OR ("tipoDocumento" IS NOT NULL AND "numeroDocumento" IS NOT NULL AND (
      ("tipoDocumento" = 'DNI' AND "numeroDocumento" ~ '^\d{8}$')
      OR ("tipoDocumento" = 'RUC' AND "numeroDocumento" ~ '^\d{11}$')
    ))
  ),
  ADD CONSTRAINT cliente_contacto_representacion_coherente CHECK (
    ("representacionVerificadaEn" IS NULL) = ("representacionVerificadaPorId" IS NULL)
    AND ("representacionVerificadaEn" IS NULL OR "esRepresentanteLegal" = TRUE)
  );

ALTER TABLE "TipoProducto"
  ADD CONSTRAINT tipo_producto_componentes_no_negativos CHECK (
    "cantidadCamisetas" >= 0 AND "cantidadShorts" >= 0
    AND "cantidadParesMedias" >= 0 AND "cantidadFaldas" >= 0
  ),
  ADD CONSTRAINT tipo_producto_al_menos_un_componente CHECK (
    "cantidadCamisetas" + "cantidadShorts" + "cantidadParesMedias" + "cantidadFaldas" > 0
  );

ALTER TABLE "ColorPedido"
  ADD CONSTRAINT color_hex_formato CHECK (
    "codigoHex" IS NULL OR "codigoHex" ~ '^#[0-9A-Fa-f]{6}$'
  ),
  ADD CONSTRAINT color_cmyk_completo CHECK (
    ("cmykC" IS NULL AND "cmykM" IS NULL AND "cmykY" IS NULL AND "cmykK" IS NULL)
    OR
    ("cmykC" BETWEEN 0 AND 100 AND "cmykM" BETWEEN 0 AND 100
      AND "cmykY" BETWEEN 0 AND 100 AND "cmykK" BETWEEN 0 AND 100)
  );

ALTER TABLE "DisenoVersionColor"
  ADD CONSTRAINT diseno_version_color_hex_formato CHECK (
    "codigoHexCongelado" IS NULL OR "codigoHexCongelado" ~ '^#[0-9A-Fa-f]{6}$'
  ),
  ADD CONSTRAINT diseno_version_color_cmyk_completo CHECK (
    ("cmykCCongelado" IS NULL AND "cmykMCongelado" IS NULL
      AND "cmykYCongelado" IS NULL AND "cmykKCongelado" IS NULL)
    OR
    ("cmykCCongelado" BETWEEN 0 AND 100 AND "cmykMCongelado" BETWEEN 0 AND 100
      AND "cmykYCongelado" BETWEEN 0 AND 100 AND "cmykKCongelado" BETWEEN 0 AND 100)
  );

ALTER TABLE "DisenoVersion"
  ADD CONSTRAINT diseno_version_estado_coherente CHECK (
    (estado = 'BORRADOR'
      AND "propuestoPorId" IS NULL AND "propuestoEn" IS NULL
      AND "aprobadoPorId" IS NULL AND "aprobadoEn" IS NULL AND "canalAprobacion" IS NULL
      AND "rechazadoPorId" IS NULL AND "rechazadoEn" IS NULL AND "motivoRechazo" IS NULL)
    OR
    (estado = 'PROPUESTO'
      AND "propuestoPorId" IS NOT NULL AND "propuestoEn" IS NOT NULL
      AND "aprobadoPorId" IS NULL AND "aprobadoEn" IS NULL AND "canalAprobacion" IS NULL
      AND "rechazadoPorId" IS NULL AND "rechazadoEn" IS NULL AND "motivoRechazo" IS NULL)
    OR
    (estado = 'APROBADO'
      AND "propuestoPorId" IS NOT NULL AND "propuestoEn" IS NOT NULL
      AND "aprobadoPorId" IS NOT NULL AND "aprobadoEn" IS NOT NULL AND "canalAprobacion" IS NOT NULL
      AND "rechazadoPorId" IS NULL AND "rechazadoEn" IS NULL AND "motivoRechazo" IS NULL)
    OR
    (estado = 'RECHAZADO'
      AND "propuestoPorId" IS NOT NULL AND "propuestoEn" IS NOT NULL
      AND "aprobadoPorId" IS NULL AND "aprobadoEn" IS NULL AND "canalAprobacion" IS NULL
      AND "rechazadoPorId" IS NOT NULL AND "rechazadoEn" IS NOT NULL
      AND NULLIF(BTRIM("motivoRechazo"), '') IS NOT NULL)
  ),
  ADD CONSTRAINT diseno_version_congelada_solo_aprobada CHECK (
    "congeladaEn" IS NULL OR estado = 'APROBADO'
  );

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_subtotal_positivo CHECK (subtotal > 0),
  ADD CONSTRAINT proforma_porcentaje_adelanto_valido CHECK (
    "porcentajeAdelanto" > 0 AND "porcentajeAdelanto" <= 100
  ),
  ADD CONSTRAINT proforma_adelanto_calculado CHECK (
    "montoAdelantoRequerido" = ROUND(subtotal * "porcentajeAdelanto" / 100, 2)
  ),
  ADD CONSTRAINT proforma_emision_coherente CHECK (
    (estado IN ('BORRADOR', 'ANULADA') AND "pdfGeneradoUrl" IS NULL
      AND "emitidaPorId" IS NULL AND "emitidaEn" IS NULL)
    OR
    (estado <> 'BORRADOR' AND "pdfGeneradoUrl" IS NOT NULL
      AND "emitidaPorId" IS NOT NULL AND "emitidaEn" IS NOT NULL)
  );

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_adelanto_exigido_valido CHECK (
    "adelantoExigido" > 0 AND "adelantoExigido" <= "montoAdelantoRequerido"
  ),
  ADD CONSTRAINT proforma_solo_confirmacion_se_firma CHECK (
    tipo = 'CONFIRMACION' OR estado <> 'FIRMADA'
  ),
  ADD CONSTRAINT proforma_firma_coherente CHECK (
    (estado = 'FIRMADA'
      AND "confirmadaPorId" IS NOT NULL AND "confirmadaEn" IS NOT NULL AND "canalFirma" IS NOT NULL
      AND (
        ("canalFirma" = 'CAPTURA' AND "pdfFirmadoUrl" IS NOT NULL)
        OR ("canalFirma" = 'BOTON'
          AND NULLIF(BTRIM("firmadoPorNombre"), '') IS NOT NULL
          AND (
            "firmadoPorDni" IS NOT NULL
            OR (NULLIF(BTRIM("firmadoPorTelefono"), '') IS NOT NULL AND "confirmadaEn" < TIMESTAMP '2026-11-10 00:00:00')
          ))
      ))
    OR estado <> 'FIRMADA'
  );
-- 20261108000001: el DNI de la firma tiene 8 dígitos.
ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_dni_firma_valido CHECK ("firmadoPorDni" IS NULL OR "firmadoPorDni" ~ '^[0-9]{8}$');

ALTER TABLE "Proforma"
  ADD CONSTRAINT proforma_numero_coherente CHECK (
    (estado = 'BORRADOR' AND "numeroCotizacion" IS NULL AND "documentoCongelado" IS NULL)
    OR estado = 'ANULADA'
    OR (estado NOT IN ('BORRADOR', 'ANULADA') AND (
      ("numeroCotizacion" IS NOT NULL AND "documentoCongelado" IS NOT NULL)
      OR ("numeroCotizacion" IS NULL AND "documentoCongelado" IS NULL)
      OR (tipo = 'CONFIRMACION' AND "numeroCotizacion" IS NULL)
    ))
  );

ALTER TABLE "ProformaItem"
  ADD CONSTRAINT proforma_item_cantidad_positiva CHECK (cantidad > 0),
  ADD CONSTRAINT proforma_item_precio_no_negativo CHECK ("precioUnitario" >= 0),
  ADD CONSTRAINT proforma_item_subtotal_calculado CHECK (
    subtotal = ROUND(cantidad * "precioUnitario", 2)
  );

-- R-I14 y R-I26: un pago original es positivo; solo una anulación (contrapartida ligada
-- por "anulaAPagoId", con motivo escrito) tiene monto negativo.
ALTER TABLE "Pago"
  ADD CONSTRAINT pago_monto_coherente CHECK (
    ("anulaAPagoId" IS NULL AND monto > 0 AND "motivoAnulacion" IS NULL)
    OR ("anulaAPagoId" IS NOT NULL AND monto < 0 AND NULLIF(BTRIM("motivoAnulacion"), '') IS NOT NULL)
  );

ALTER TABLE "Tarifa"
  ADD CONSTRAINT tarifa_valor_no_negativo CHECK (valor >= 0),
  ADD CONSTRAINT tarifa_vigencia_valida CHECK (
    "vigenteHasta" IS NULL OR "vigenteHasta" > "vigenteDesde"
  );

ALTER TABLE "EnlaceClientePedido"
  ADD CONSTRAINT enlace_expiracion_valida CHECK ("expiraEn" > "creadoEn"),
  ADD CONSTRAINT enlace_revocacion_valida CHECK ("revocadoEn" IS NULL OR "revocadoEn" >= "creadoEn");

ALTER TABLE "PreparacionProduccion"
  ADD CONSTRAINT preparacion_numero_positivo CHECK (numero > 0),
  ADD CONSTRAINT preparacion_observada_con_comentario CHECK (
    estado <> 'OBSERVADA' OR NULLIF(BTRIM("comentarioRevision"), '') IS NOT NULL
  ),
  ADD CONSTRAINT preparacion_aprobada_completa CHECK (
    estado <> 'APROBADA'
    OR ("revisadoPorId" IS NOT NULL AND "revisadoEn" IS NOT NULL)
  );

ALTER TABLE "PreparacionProduccionDetalle"
  ADD CONSTRAINT preparacion_detalle_medidas_positivas CHECK (
    "anchoCm" > 0 AND "largoCm" > 0
  ),
  ADD CONSTRAINT preparacion_detalle_preview_no_vacio CHECK (
    NULLIF(BTRIM("imagenPreviewUrl"), '') IS NOT NULL
  );

ALTER TABLE "ControlProduccion"
  ADD CONSTRAINT control_inicio_coherente CHECK (
    ("iniciadoPorId" IS NULL AND "iniciadoEn" IS NULL)
    OR ("iniciadoPorId" IS NOT NULL AND "iniciadoEn" IS NOT NULL)
  ),
  ADD CONSTRAINT control_fin_coherente CHECK (
    ("finalizadoPorId" IS NULL AND "finalizadoEn" IS NULL)
    OR ("finalizadoPorId" IS NOT NULL AND "finalizadoEn" IS NOT NULL
      AND "iniciadoEn" IS NOT NULL AND "finalizadoEn" >= "iniciadoEn")
  );

ALTER TABLE "Nesting"
  ADD CONSTRAINT nesting_geometria_valida CHECK ("anchoImpresionCm" > 0 AND "largoTotalCm" > 0);

ALTER TABLE "NestingParte"
  ADD CONSTRAINT nesting_parte_numero_positivo CHECK ("numeroParte" > 0),
  ADD CONSTRAINT nesting_parte_geometria_valida CHECK ("anchoCm" > 0 AND "largoCm" > 0);

ALTER TABLE "BloquePedido"
  ADD CONSTRAINT bloque_cierre_actor_coherente CHECK (
    (estado <> 'CERRADO' AND "canalCierre" IS NULL AND "cerradoEn" IS NULL
      AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NULL)
    OR
    (estado = 'CERRADO' AND "cerradoEn" IS NOT NULL AND (
      ("canalCierre" = 'RECEPCIONISTA' AND "cerradoPorUsuarioId" IS NOT NULL AND "cerradoPorEnlaceId" IS NULL)
      OR ("canalCierre" = 'CLIENTE_ENLACE' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NOT NULL)
      OR ("canalCierre" = 'SISTEMA' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NULL)
    ))
  );

ALTER TABLE "VersionBloque"
  ADD CONSTRAINT version_bloque_numero_positivo CHECK (numero > 0),
  ADD CONSTRAINT version_bloque_actor_coherente CHECK (
    ("canalCierre" = 'RECEPCIONISTA' AND "cerradoPorUsuarioId" IS NOT NULL AND "cerradoPorEnlaceId" IS NULL)
    OR ("canalCierre" = 'CLIENTE_ENLACE' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NOT NULL)
    OR ("canalCierre" = 'SISTEMA' AND "cerradoPorUsuarioId" IS NULL AND "cerradoPorEnlaceId" IS NULL)
  );

ALTER TABLE "ExcepcionPrenda"
  ADD CONSTRAINT excepcion_actor_exclusivo CHECK (
    ("creadoPorUsuarioId" IS NOT NULL)::int + ("creadoPorEnlaceId" IS NOT NULL)::int = 1
  );

ALTER TABLE "Personalizacion"
  ADD CONSTRAINT personalizacion_actor_exclusivo CHECK (
    ("creadoPorUsuarioId" IS NOT NULL)::int + ("creadoPorEnlaceId" IS NOT NULL)::int = 1
  ),
  ADD CONSTRAINT personalizacion_contenido_no_vacio CHECK (NULLIF(BTRIM(contenido), '') IS NOT NULL);

ALTER TABLE "RegistroCambio"
  ADD CONSTRAINT registro_cambio_actor_coherente CHECK (
    (origen = 'USUARIO' AND "autorUsuarioId" IS NOT NULL AND "autorEnlaceId" IS NULL)
    OR (origen = 'CLIENTE_ENLACE' AND "autorUsuarioId" IS NULL AND "autorEnlaceId" IS NOT NULL)
    OR (origen = 'SISTEMA' AND "autorUsuarioId" IS NULL AND "autorEnlaceId" IS NULL)
  );

ALTER TABLE "DatosEntrega"
  ADD CONSTRAINT datos_entrega_modalidad_coherente CHECK (
  (modalidad = 'RECOJO_EN_LOCAL' AND (("nombreCompleto" IS NULL AND dni IS NULL AND celular IS NULL) OR (NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL AND COALESCE(dni, '') ~ '^[0-9]{8}$')) AND ciudad IS NULL AND distrito IS NULL AND departamento IS NULL AND provincia IS NULL AND "agenciaDestino" IS NULL AND agencia IS NULL AND referencia IS NULL AND direccion IS NULL)
  OR (modalidad IN ('ENVIO_LOCAL','ENVIO_PROVINCIA') AND NULLIF(BTRIM("nombreCompleto"), '') IS NOT NULL AND NULLIF(BTRIM(dni), '') IS NOT NULL AND NULLIF(BTRIM(celular), '') IS NOT NULL AND NULLIF(BTRIM(agencia), '') IS NOT NULL AND ((NULLIF(BTRIM(departamento), '') IS NOT NULL AND NULLIF(BTRIM(provincia), '') IS NOT NULL AND NULLIF(BTRIM(distrito), '') IS NOT NULL) OR (departamento IS NULL AND provincia IS NULL AND NULLIF(BTRIM(ciudad), '') IS NOT NULL)))
);

-- -----------------------------------------------------------------------------
-- ÍNDICES PARCIALES
-- -----------------------------------------------------------------------------

CREATE UNIQUE INDEX prenda_numero_unico_normalizado_por_grupo
ON "Prenda" ("grupoId", UPPER(BTRIM(numero)))
WHERE "politicaNumeracion" = 'UNICA'
  AND numero IS NOT NULL
  AND BTRIM(numero) <> ''
  AND UPPER(BTRIM(numero)) <> 'S/N';

CREATE UNIQUE INDEX enlace_unico_no_revocado_por_pedido
ON "EnlaceClientePedido" ("pedidoId")
WHERE "revocadoEn" IS NULL;

-- A lo sumo un contacto principal por cliente.
CREATE UNIQUE INDEX cliente_contacto_principal_unico
ON "ClienteContacto" ("clienteId")
WHERE "esPrincipal" = true;

-- Al confirmar la transacción debe existir exactamente un contacto principal.
-- La creación de Cliente y su primer contacto se realiza en una sola transacción.
CREATE OR REPLACE FUNCTION sipes_exigir_contacto_principal_cliente()
RETURNS TRIGGER LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cliente_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'Cliente' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    v_cliente_id := NEW.id;
  ELSE
    IF TG_OP = 'UPDATE' AND NEW."clienteId" IS DISTINCT FROM OLD."clienteId" THEN
      RAISE EXCEPTION 'No se puede trasladar un contacto a otro cliente';
    END IF;
    IF TG_OP = 'DELETE' THEN
      v_cliente_id := OLD."clienteId";
    ELSE
      v_cliente_id := NEW."clienteId";
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM "Cliente" WHERE id = v_cliente_id)
     AND (SELECT COUNT(*) FROM "ClienteContacto"
          WHERE "clienteId" = v_cliente_id AND "esPrincipal" = TRUE) <> 1 THEN
    RAISE EXCEPTION 'Cada cliente debe tener exactamente un contacto principal';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_cliente_contacto_principal
AFTER INSERT OR UPDATE ON "Cliente"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION sipes_exigir_contacto_principal_cliente();

CREATE CONSTRAINT TRIGGER trg_cliente_contacto_principal_contacto
AFTER INSERT OR UPDATE OR DELETE ON "ClienteContacto"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION sipes_exigir_contacto_principal_cliente();

CREATE UNIQUE INDEX proforma_unica_activa_por_pedido_y_tipo
ON "Proforma" ("pedidoId", "tipo")
WHERE estado IN ('GENERADA', 'ENVIADA', 'FIRMADA');

CREATE UNIQUE INDEX preparacion_unica_aprobada_por_pedido
ON "PreparacionProduccion" ("pedidoId")
WHERE estado = 'APROBADA';

CREATE UNIQUE INDEX tarifa_unica_activa_por_concepto
ON "Tarifa" (tipo, concepto)
WHERE activo = TRUE AND "vigenteHasta" IS NULL;
