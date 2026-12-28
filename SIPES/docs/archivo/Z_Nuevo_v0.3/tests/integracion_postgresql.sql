\set ON_ERROR_STOP on

BEGIN;

INSERT INTO "Usuario" (id, nombre, email, "passwordHash", rol, "actualizadoEn") VALUES
  ('usr_rec', 'Recepción', 'rec@test.local', 'x', 'RECEPCIONISTA', CURRENT_TIMESTAMP),
  ('usr_dis', 'Diseño', 'dis@test.local', 'x', 'DISENO', CURRENT_TIMESTAMP),
  ('usr_prod', 'Producción', 'prod@test.local', 'x', 'OPERARIO_PRODUCCION', CURRENT_TIMESTAMP),
  ('usr_admin', 'Admin', 'admin@test.local', 'x', 'ADMINISTRADOR', CURRENT_TIMESTAMP);

INSERT INTO "Cliente" (
  id, tipo, "tipoDocumento", "numeroDocumento", "nombreFacturacion", "actualizadoEn"
) VALUES ('cli_1', 'CLUB', 'RUC', '20123456789', 'Club de prueba', CURRENT_TIMESTAMP);

INSERT INTO "ClienteContacto" (
  id, "clienteId", "nombreCompleto", telefono, "esPrincipal", "actualizadoEn"
) VALUES ('con_1', 'cli_1', 'Delegado de prueba', '999888777', TRUE, CURRENT_TIMESTAMP);

-- Fuerza la comprobación diferida: el cliente debe tener un único principal.
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;

INSERT INTO "Pedido" (
  id, codigo, "clienteId", "contactoClienteId", "responsableInternoId", estado, "creadoPorId", "actualizadoEn"
) VALUES (
  'ped_1', 'SUB-TEST-001', 'cli_1', 'con_1', 'usr_rec', 'EN_RECOLECCION', 'usr_rec', CURRENT_TIMESTAMP
);

INSERT INTO "Cliente" (
  id, tipo, "tipoDocumento", "numeroDocumento", "nombreFacturacion", "actualizadoEn"
) VALUES ('cli_2', 'PARTICULAR', 'DNI', '12345678', 'Otra persona', CURRENT_TIMESTAMP);
INSERT INTO "ClienteContacto" (
  id, "clienteId", "nombreCompleto", telefono, "esPrincipal", "actualizadoEn"
) VALUES ('con_otro_cliente', 'cli_2', 'Otra persona', '999111222', TRUE, CURRENT_TIMESTAMP);

DO $$
BEGIN
  BEGIN
    INSERT INTO "Cliente" (
      id, tipo, "tipoDocumento", "numeroDocumento", "nombreFacturacion", "actualizadoEn"
    ) VALUES ('cli_club_dni', 'CLUB', 'DNI', '87654321', 'Club inválido', CURRENT_TIMESTAMP);
    RAISE EXCEPTION 'NO_RECHAZO_CLUB_CON_DNI';
  EXCEPTION WHEN check_violation THEN
    IF POSITION('cliente_tipo_documento_valido' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;

  BEGIN
    UPDATE "Pedido" SET "contactoClienteId" = 'con_otro_cliente' WHERE id = 'ped_1';
    RAISE EXCEPTION 'NO_RECHAZO_CONTACTO_AJENO';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;
END;
$$;

UPDATE "BloquePedido"
SET id = CASE tipo WHEN 'DISENO' THEN 'blo_dis' WHEN 'LISTA' THEN 'blo_lis' ELSE 'blo_com' END
WHERE "pedidoId" = 'ped_1';

INSERT INTO "TipoProducto" (
  id, codigo, nombre, "cantidadCamisetas", "cantidadShorts", "cantidadParesMedias", "cantidadFaldas"
) VALUES ('tp_cam', 'CAMISETA', 'Camiseta', 1, 0, 0, 0);

INSERT INTO "TallaCatalogo" (id, "tipoProductoId", codigo, etiqueta)
VALUES ('talla_m', 'tp_cam', 'M', 'M');

INSERT INTO "Atributo" (id, codigo, nombre, obligatorio, "criticoProduccion")
VALUES ('atr_tela', 'TELA', 'Tela', TRUE, TRUE);

INSERT INTO "ValorAtributo" (id, "atributoId", codigo, etiqueta) VALUES
  ('tela_dry', 'atr_tela', 'DRY_FIT', 'Dry Fit'),
  ('tela_micro', 'atr_tela', 'MICROFIBRA', 'Microfibra');

INSERT INTO "Diseno" (
  id, "pedidoId", nombre, "tipoJugador", "creadoPorId", "actualizadoEn"
) VALUES
  ('dis_principal', 'ped_1', 'Principal', 'JUGADOR', 'usr_rec', CURRENT_TIMESTAMP),
  ('dis_alterna', 'ped_1', 'Alterna', 'JUGADOR', 'usr_rec', CURRENT_TIMESTAMP);

INSERT INTO "ConfiguracionDiseno" (id, "disenoId", "actualizadoEn") VALUES
  ('cfg_principal', 'dis_principal', CURRENT_TIMESTAMP),
  ('cfg_alterna', 'dis_alterna', CURRENT_TIMESTAMP);

INSERT INTO "ValorConfiguracionDiseno" (id, "configuracionDisenoId", "atributoId", "valorAtributoId") VALUES
  ('vc_principal_tela', 'cfg_principal', 'atr_tela', 'tela_dry'),
  ('vc_alterna_tela', 'cfg_alterna', 'atr_tela', 'tela_micro');

INSERT INTO "DisenoTipoProducto" ("disenoId", "tipoProductoId") VALUES
  ('dis_principal', 'tp_cam'),
  ('dis_alterna', 'tp_cam');

INSERT INTO "ColorPedido" (
  id, "pedidoId", nombre, "codigoHex", "cmykC", "cmykM", "cmykY", "cmykK"
) VALUES
  ('col_azul', 'ped_1', 'Azul', '#003366', 100, 80, 30, 20),
  ('col_rojo', 'ped_1', 'Rojo', '#CC0000', 0, 100, 100, 20);

INSERT INTO "DisenoVersion" (id, "disenoId", numero, "imagenUrl", "creadoPorId") VALUES
  ('dv_principal_1', 'dis_principal', 1, '/principal-v1.png', 'usr_rec'),
  ('dv_alterna_1', 'dis_alterna', 1, '/alterna-v1.png', 'usr_rec');

INSERT INTO "DisenoVersionColor" (id, "disenoVersionId", "colorPedidoId", rol, orden) VALUES
  ('dvc_principal', 'dv_principal_1', 'col_azul', 'BASE', 1),
  ('dvc_alterna', 'dv_alterna_1', 'col_rojo', 'BASE', 1);

UPDATE "DisenoVersion"
SET estado = 'PROPUESTO', "propuestoPorId" = 'usr_rec', "propuestoEn" = CURRENT_TIMESTAMP
WHERE id IN ('dv_principal_1', 'dv_alterna_1');

UPDATE "DisenoVersion"
SET estado = 'APROBADO', "aprobadoPorId" = 'usr_rec', "aprobadoEn" = CURRENT_TIMESTAMP,
    "canalAprobacion" = 'WHATSAPP'
WHERE id IN ('dv_principal_1', 'dv_alterna_1');

UPDATE "Diseno" SET "versionAprobadaId" = 'dv_principal_1' WHERE id = 'dis_principal';
UPDATE "Diseno" SET "versionAprobadaId" = 'dv_alterna_1' WHERE id = 'dis_alterna';

INSERT INTO "Grupo" (id, "pedidoId", nombre, "tipoProductoId", "cantidadContratada")
VALUES ('gru_1', 'ped_1', 'Jugadores', 'tp_cam', 2);

INSERT INTO "Participante" (id, "grupoId", "nombrePersona", "actualizadoEn") VALUES
  ('par_1', 'gru_1', 'Jugador uno', CURRENT_TIMESTAMP),
  ('par_2', 'gru_1', 'Jugador dos', CURRENT_TIMESTAMP);

INSERT INTO "Prenda" (
  id, "participanteId", "grupoId", "tipoProductoId", "tallaId", "disenoId",
  "nombreEnPrenda", numero, "actualizadoEn"
) VALUES
  ('pre_1', 'par_1', 'gru_1', 'tp_cam', 'talla_m', 'dis_principal', 'UNO', '10', CURRENT_TIMESTAMP),
  ('pre_2', 'par_2', 'gru_1', 'tp_cam', 'talla_m', 'dis_alterna', 'DOS', '11', CURRENT_TIMESTAMP);

DO $$
BEGIN
  BEGIN
    PERFORM sipes_cerrar_bloque(
      'ped_1', 'DISENO', 'RECEPCIONISTA', 'usr_rec', NULL,
      '{"schemaVersion":"1.0","tipoBloque":"DISENO","pedido":{"id":"ped_1"},"datos":{"disenos":[]}}'::jsonb,
      NULL
    );
    RAISE EXCEPTION 'NO_RECHAZO_SNAPSHOT_INCOMPLETO';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_SNAPSHOT_INCOMPLETO'
      OR POSITION('no cubre exactamente' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
  IF EXISTS (SELECT 1 FROM "VersionBloque" WHERE "bloqueId" = 'blo_dis')
    OR (SELECT estado FROM "BloquePedido" WHERE id = 'blo_dis') <> 'ABIERTO' THEN
    RAISE EXCEPTION 'El cierre fallido dejó efectos parciales';
  END IF;
END;
$$;

SELECT sipes_cerrar_bloque(
  'ped_1', 'DISENO', 'RECEPCIONISTA', 'usr_rec', NULL,
  '{
    "schemaVersion":"1.0","tipoBloque":"DISENO","pedido":{"id":"ped_1","codigo":"INCORRECTO"},
    "datos":{"disenos":[
      {"id":"dis_principal","versionAprobada":{"id":"dv_principal_1"},"productosPermitidos":[],"configuracion":[],"colores":[]},
      {"id":"dis_alterna","versionAprobada":{"id":"dv_alterna_1"},"productosPermitidos":[],"configuracion":[],"colores":[]}
    ]}
  }'::jsonb,
  NULL
);

SELECT sipes_cerrar_bloque(
  'ped_1', 'LISTA', 'RECEPCIONISTA', 'usr_rec', NULL,
  '{
    "schemaVersion":"1.0","tipoBloque":"LISTA","pedido":{"id":"ped_1"},
    "datos":{"grupos":[
      {"id":"gru_1","participantes":[
        {"id":"par_1","prendas":[{"id":"pre_1"}]},
        {"id":"par_2","prendas":[{"id":"pre_2"}]}
      ]}
    ]}
  }'::jsonb,
  NULL
);

DO $$
BEGIN
  IF (SELECT contenido #>> '{pedido,codigo}' FROM "VersionBloque" WHERE "bloqueId" = 'blo_dis' AND numero = 1)
      <> 'SUB-TEST-001' THEN
    RAISE EXCEPTION 'La función no reconstruyó la cabecera canónica';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "VersionBloque"
    WHERE "hashContenido" IS NULL OR contenido->>'schemaVersion' <> '1.0'
  ) THEN RAISE EXCEPTION 'Snapshot sin contrato o hash'; END IF;
END;
$$;

UPDATE "Pedido" SET estado = 'EN_REVISION' WHERE id = 'ped_1';
SELECT sipes_reabrir_bloque('ped_1', 'DISENO', 'usr_rec', 'Prueba de nuevo cierre');

UPDATE "ColorPedido" SET "codigoHex" = '#FFFFFF' WHERE id = 'col_azul';

DO $$
BEGIN
  IF (SELECT "codigoHexCongelado" FROM "DisenoVersionColor" WHERE id = 'dvc_principal') <> '#003366' THEN
    RAISE EXCEPTION 'El color histórico cambió junto con ColorPedido';
  END IF;
  BEGIN
    UPDATE "DisenoVersion" SET "imagenUrl" = '/reemplazo-silencioso.png' WHERE id = 'dv_principal_1';
    RAISE EXCEPTION 'NO_RECHAZO_IMAGEN_HISTORICA';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_IMAGEN_HISTORICA'
      OR POSITION('inmutable' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
END;
$$;

SELECT sipes_cerrar_bloque(
  'ped_1', 'DISENO', 'RECEPCIONISTA', 'usr_rec', NULL,
  '{
    "schemaVersion":"1.0","tipoBloque":"DISENO","pedido":{"id":"ped_1"},
    "datos":{"disenos":[
      {"id":"dis_principal","versionAprobada":{"id":"dv_principal_1"},"productosPermitidos":[],"configuracion":[],"colores":[]},
      {"id":"dis_alterna","versionAprobada":{"id":"dv_alterna_1"},"productosPermitidos":[],"configuracion":[],"colores":[]}
    ]}
  }'::jsonb,
  'Nuevo cierre de prueba'
);

UPDATE "Pedido" SET estado = 'EN_REVISION' WHERE id = 'ped_1';

DO $$
DECLARE
  v_diseno_viejo TEXT := (SELECT id FROM "VersionBloque" WHERE "bloqueId" = 'blo_dis' AND numero = 1);
  v_lista_actual TEXT := (SELECT id FROM "VersionBloque" WHERE "bloqueId" = 'blo_lis' AND numero = 1);
BEGIN
  BEGIN
    INSERT INTO "Proforma" (
      id, "pedidoId", version, "versionBloqueDisenoId", "versionBloqueListaId",
      subtotal, "montoAdelantoRequerido", "creadoPorId"
    ) VALUES ('prof_stale', 'ped_1', 99, v_diseno_viejo, v_lista_actual, 1000, 500, 'usr_rec');
    RAISE EXCEPTION 'NO_RECHAZO_SNAPSHOT_OBSOLETO';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_SNAPSHOT_OBSOLETO'
      OR POSITION('cierres vigentes' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
END;
$$;

INSERT INTO "Proforma" (
  id, "pedidoId", version, "versionBloqueDisenoId", "versionBloqueListaId",
  subtotal, "montoAdelantoRequerido", "creadoPorId"
) VALUES (
  'prof_1', 'ped_1', 1,
  (SELECT id FROM "VersionBloque" WHERE "bloqueId" = 'blo_dis' AND numero = 2),
  (SELECT id FROM "VersionBloque" WHERE "bloqueId" = 'blo_lis' AND numero = 1),
  1000, 500, 'usr_rec'
);

INSERT INTO "ProformaItem" (
  id, "proformaId", tipo, "descripcionCongelada", cantidad, "precioUnitario", subtotal, orden
) VALUES ('pfi_1', 'prof_1', 'PRODUCTO', 'Dos camisetas', 2, 400, 800, 1);

DO $$
BEGIN
  BEGIN
    UPDATE "Proforma"
    SET estado = 'GENERADA', "pdfGeneradoUrl" = '/proforma.pdf',
        "emitidaPorId" = 'usr_rec', "emitidaEn" = CURRENT_TIMESTAMP
    WHERE id = 'prof_1';
    RAISE EXCEPTION 'NO_RECHAZO_TOTAL_ITEMS';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_TOTAL_ITEMS'
      OR POSITION('suma de sus ítems' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
END;
$$;

UPDATE "ProformaItem" SET cantidad = 2, "precioUnitario" = 500, subtotal = 1000 WHERE id = 'pfi_1';
UPDATE "Proforma"
SET estado = 'GENERADA', "pdfGeneradoUrl" = '/proforma.pdf',
    "emitidaPorId" = 'usr_rec', "emitidaEn" = CURRENT_TIMESTAMP
WHERE id = 'prof_1';

DO $$
BEGIN
  BEGIN
    UPDATE "ProformaItem" SET "descripcionCongelada" = 'Edición indebida' WHERE id = 'pfi_1';
    RAISE EXCEPTION 'NO_RECHAZO_ITEM_EMITIDO';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_ITEM_EMITIDO'
      OR POSITION('solo se modifican mientras' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
END;
$$;

UPDATE "Proforma" SET estado = 'ENVIADA' WHERE id = 'prof_1';
UPDATE "Proforma"
SET estado = 'FIRMADA', "pdfFirmadoUrl" = '/proforma-firmada.pdf',
    "confirmadaPorId" = 'usr_rec', "confirmadaEn" = CURRENT_TIMESTAMP
WHERE id = 'prof_1';

INSERT INTO "Pago" (
  id, "pedidoId", "proformaId", monto, medio, "numeroOperacion", "registradoPorId"
) VALUES ('pago_1', 'ped_1', 'prof_1', 500, 'TRANSFERENCIA', 'OP-1', 'usr_rec');

UPDATE "Pedido" SET estado = 'EN_DISENO' WHERE id = 'ped_1';

INSERT INTO "PreparacionProduccion" (
  id, "pedidoId", "versionBloqueDisenoId", "versionBloqueListaId", numero, "creadoPorId"
) VALUES (
  'prep_1', 'ped_1',
  (SELECT id FROM "VersionBloque" WHERE "bloqueId" = 'blo_dis' AND numero = 2),
  (SELECT id FROM "VersionBloque" WHERE "bloqueId" = 'blo_lis' AND numero = 1),
  1, 'usr_dis'
);

INSERT INTO "PreparacionProduccionDetalle" (
  id, "preparacionProduccionId", "disenoId", "telaValorId", "imagenPreviewUrl", "anchoCm", "largoCm"
) VALUES
  ('ppd_principal', 'prep_1', 'dis_principal', 'tela_dry', '/prep-principal.png', 180, 300),
  ('ppd_alterna', 'prep_1', 'dis_alterna', 'tela_micro', '/prep-alterna.png', 180, 240);

UPDATE "PreparacionProduccion"
SET estado = 'PARA_REVISION', "enviadoPorId" = 'usr_dis', "enviadoEn" = CURRENT_TIMESTAMP
WHERE id = 'prep_1';
UPDATE "PreparacionProduccion"
SET estado = 'APROBADA', "revisadoPorId" = 'usr_rec', "revisadoEn" = CURRENT_TIMESTAMP
WHERE id = 'prep_1';

DO $$
BEGIN
  IF (SELECT COUNT(DISTINCT "telaValorId") FROM "PreparacionProduccionDetalle" WHERE "preparacionProduccionId" = 'prep_1') <> 2 THEN
    RAISE EXCEPTION 'La preparación no conservó telas distintas';
  END IF;
END;
$$;

INSERT INTO "DatosEntrega" (id, "pedidoId", modalidad, "actualizadoEn")
VALUES ('ent_1', 'ped_1', 'RECOJO_EN_LOCAL', CURRENT_TIMESTAMP);

UPDATE "Pedido" SET estado = 'COLA_PRODUCCION' WHERE id = 'ped_1';
INSERT INTO "ControlProduccion" (id, "pedidoId", "iniciadoPorId", "iniciadoEn")
VALUES ('ctrl_1', 'ped_1', 'usr_prod', CURRENT_TIMESTAMP);
UPDATE "Pedido" SET estado = 'EN_PRODUCCION' WHERE id = 'ped_1';

DO $$
BEGIN
  IF (SELECT estado FROM "BloquePedido" WHERE id = 'blo_com') <> 'ABIERTO' THEN
    RAISE EXCEPTION 'Comercial se cerró solo con el adelanto';
  END IF;
END;
$$;

INSERT INTO "Pago" (
  id, "pedidoId", "proformaId", monto, medio, "numeroOperacion", "registradoPorId"
) VALUES ('pago_2', 'ped_1', 'prof_1', 500, 'YAPE', 'OP-2', 'usr_rec');

DO $$
BEGIN
  IF (SELECT estado FROM "BloquePedido" WHERE id = 'blo_com') <> 'CERRADO' THEN
    RAISE EXCEPTION 'Comercial no cerró al completar saldo en Producción';
  END IF;
  IF (SELECT jsonb_array_length(contenido #> '{datos,proforma,items}')
      FROM "VersionBloque" WHERE "bloqueId" = 'blo_com' AND numero = 1) <> 1 THEN
    RAISE EXCEPTION 'El snapshot Comercial no contiene sus ítems';
  END IF;
  BEGIN
    UPDATE "DatosEntrega" SET "codigoRecojo" = 'CAMBIO' WHERE id = 'ent_1';
    RAISE EXCEPTION 'NO_RECHAZO_COMERCIAL_CERRADO';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_COMERCIAL_CERRADO'
      OR POSITION('Comercial está cerrado' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
END;
$$;

INSERT INTO "Nesting" (
  id, codigo, "telaId", "anchoImpresionCm", "largoTotalCm", "creadoPorId"
) VALUES
  ('nest_dry', 'NEST-DRY', 'tela_dry', 180, 300, 'usr_prod'),
  ('nest_micro', 'NEST-MICRO', 'tela_micro', 180, 240, 'usr_prod');

INSERT INTO "NestingParte" (
  id, "nestingId", "pedidoId", "preparacionProduccionDetalleId", "numeroParte", "anchoCm", "largoCm"
) VALUES
  ('np_1', 'nest_dry', 'ped_1', 'ppd_principal', 1, 180, 300),
  ('np_2', 'nest_micro', 'ped_1', 'ppd_alterna', 1, 180, 240);

DO $$
BEGIN
  BEGIN
    INSERT INTO "NestingParte" (
      id, "nestingId", "pedidoId", "preparacionProduccionDetalleId", "numeroParte", "anchoCm", "largoCm"
    ) VALUES ('np_invalida', 'nest_dry', 'ped_1', 'ppd_alterna', 2, 180, 10);
    RAISE EXCEPTION 'NO_RECHAZO_TELA_NESTING';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'NO_RECHAZO_TELA_NESTING'
      OR POSITION('no coincide' IN SQLERRM) = 0 THEN RAISE; END IF;
  END;
END;
$$;

ROLLBACK;

\echo 'OK: integración PostgreSQL SIPES completada'
