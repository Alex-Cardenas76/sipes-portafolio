-- Catálogos y tarifas de Sublitex (2026-10-23).
-- Generado por Backend/scripts/generar-sql-catalogo.ts desde Backend/prisma/datos/catalogo-sublitex.json.
-- No lo edite a mano: cambie el JSON y vuelva a generarlo con `npm run catalogos:sql`.
--
-- Qué hace: inserta lo que falta. Si un registro ya existe (mismo código), lo deja como está; nunca modifica ni borra.
-- Es seguro ejecutarlo más de una vez.
-- Requisito: la migración 20261023000000_tarifa_base_calculo (columna Tarifa.base) debe estar aplicada.
-- Ejecútelo en el editor SQL de Supabase con el rol postgres, primero en la base de pruebas.

BEGIN;

-- Tipos de producto (cantidades de camisetas, shorts, pares de medias y faldas que incluye cada uno)
INSERT INTO "TipoProducto" (id, codigo, nombre, orden, "cantidadCamisetas", "cantidadShorts", "cantidadParesMedias", "cantidadFaldas")
VALUES
    ('cat_tp_camiseta', 'CAMISETA', 'Camiseta sola', 1, 1, 0, 0, 0),
    ('cat_tp_camiseta_short', 'CAMISETA_SHORT', 'Camiseta + short', 2, 1, 1, 0, 0),
    ('cat_tp_kit_completo', 'KIT_COMPLETO', 'Kit completo', 3, 1, 1, 1, 0),
    ('cat_tp_short', 'SHORT', 'Short solo', 4, 0, 1, 0, 0),
    ('cat_tp_medias', 'MEDIAS', 'Medias', 5, 0, 0, 1, 0),
    ('cat_tp_falda', 'FALDA', 'Falda deportiva', 6, 0, 0, 0, 1),
    ('cat_tp_manga_sol', 'MANGA_SOL', 'Manga para el sol (par)', 7, 0, 0, 0, 0)
ON CONFLICT (codigo) DO NOTHING;

-- Tallas de cada tipo de producto
INSERT INTO "TallaCatalogo" (id, "tipoProductoId", codigo, etiqueta, orden)
SELECT v.id, t.id, v.codigo, v.etiqueta, v.orden
FROM (VALUES
    ('cat_ta_camiseta_6', 'CAMISETA', '6', '6', 1),
    ('cat_ta_camiseta_8', 'CAMISETA', '8', '8', 2),
    ('cat_ta_camiseta_10', 'CAMISETA', '10', '10', 3),
    ('cat_ta_camiseta_12', 'CAMISETA', '12', '12', 4),
    ('cat_ta_camiseta_14', 'CAMISETA', '14', '14', 5),
    ('cat_ta_camiseta_16', 'CAMISETA', '16', '16', 6),
    ('cat_ta_camiseta_s', 'CAMISETA', 'S', 'S', 7),
    ('cat_ta_camiseta_m', 'CAMISETA', 'M', 'M', 8),
    ('cat_ta_camiseta_l', 'CAMISETA', 'L', 'L', 9),
    ('cat_ta_camiseta_xl', 'CAMISETA', 'XL', 'XL', 10),
    ('cat_ta_camiseta_xxl', 'CAMISETA', 'XXL', 'XXL', 11),
    ('cat_ta_camiseta_xxxl', 'CAMISETA', 'XXXL', 'XXXL', 12),
    ('cat_ta_camiseta_short_6', 'CAMISETA_SHORT', '6', '6', 1),
    ('cat_ta_camiseta_short_8', 'CAMISETA_SHORT', '8', '8', 2),
    ('cat_ta_camiseta_short_10', 'CAMISETA_SHORT', '10', '10', 3),
    ('cat_ta_camiseta_short_12', 'CAMISETA_SHORT', '12', '12', 4),
    ('cat_ta_camiseta_short_14', 'CAMISETA_SHORT', '14', '14', 5),
    ('cat_ta_camiseta_short_16', 'CAMISETA_SHORT', '16', '16', 6),
    ('cat_ta_camiseta_short_s', 'CAMISETA_SHORT', 'S', 'S', 7),
    ('cat_ta_camiseta_short_m', 'CAMISETA_SHORT', 'M', 'M', 8),
    ('cat_ta_camiseta_short_l', 'CAMISETA_SHORT', 'L', 'L', 9),
    ('cat_ta_camiseta_short_xl', 'CAMISETA_SHORT', 'XL', 'XL', 10),
    ('cat_ta_camiseta_short_xxl', 'CAMISETA_SHORT', 'XXL', 'XXL', 11),
    ('cat_ta_camiseta_short_xxxl', 'CAMISETA_SHORT', 'XXXL', 'XXXL', 12),
    ('cat_ta_kit_completo_6', 'KIT_COMPLETO', '6', '6', 1),
    ('cat_ta_kit_completo_8', 'KIT_COMPLETO', '8', '8', 2),
    ('cat_ta_kit_completo_10', 'KIT_COMPLETO', '10', '10', 3),
    ('cat_ta_kit_completo_12', 'KIT_COMPLETO', '12', '12', 4),
    ('cat_ta_kit_completo_14', 'KIT_COMPLETO', '14', '14', 5),
    ('cat_ta_kit_completo_16', 'KIT_COMPLETO', '16', '16', 6),
    ('cat_ta_kit_completo_s', 'KIT_COMPLETO', 'S', 'S', 7),
    ('cat_ta_kit_completo_m', 'KIT_COMPLETO', 'M', 'M', 8),
    ('cat_ta_kit_completo_l', 'KIT_COMPLETO', 'L', 'L', 9),
    ('cat_ta_kit_completo_xl', 'KIT_COMPLETO', 'XL', 'XL', 10),
    ('cat_ta_kit_completo_xxl', 'KIT_COMPLETO', 'XXL', 'XXL', 11),
    ('cat_ta_kit_completo_xxxl', 'KIT_COMPLETO', 'XXXL', 'XXXL', 12),
    ('cat_ta_short_6', 'SHORT', '6', '6', 1),
    ('cat_ta_short_8', 'SHORT', '8', '8', 2),
    ('cat_ta_short_10', 'SHORT', '10', '10', 3),
    ('cat_ta_short_12', 'SHORT', '12', '12', 4),
    ('cat_ta_short_14', 'SHORT', '14', '14', 5),
    ('cat_ta_short_16', 'SHORT', '16', '16', 6),
    ('cat_ta_short_s', 'SHORT', 'S', 'S', 7),
    ('cat_ta_short_m', 'SHORT', 'M', 'M', 8),
    ('cat_ta_short_l', 'SHORT', 'L', 'L', 9),
    ('cat_ta_short_xl', 'SHORT', 'XL', 'XL', 10),
    ('cat_ta_short_xxl', 'SHORT', 'XXL', 'XXL', 11),
    ('cat_ta_short_xxxl', 'SHORT', 'XXXL', 'XXXL', 12),
    ('cat_ta_medias_6', 'MEDIAS', '6', '6', 1),
    ('cat_ta_medias_8', 'MEDIAS', '8', '8', 2),
    ('cat_ta_medias_10', 'MEDIAS', '10', '10', 3),
    ('cat_ta_medias_12', 'MEDIAS', '12', '12', 4),
    ('cat_ta_medias_14', 'MEDIAS', '14', '14', 5),
    ('cat_ta_medias_16', 'MEDIAS', '16', '16', 6),
    ('cat_ta_medias_s', 'MEDIAS', 'S', 'S', 7),
    ('cat_ta_medias_m', 'MEDIAS', 'M', 'M', 8),
    ('cat_ta_medias_l', 'MEDIAS', 'L', 'L', 9),
    ('cat_ta_medias_xl', 'MEDIAS', 'XL', 'XL', 10),
    ('cat_ta_medias_xxl', 'MEDIAS', 'XXL', 'XXL', 11),
    ('cat_ta_medias_xxxl', 'MEDIAS', 'XXXL', 'XXXL', 12),
    ('cat_ta_falda_6', 'FALDA', '6', '6', 1),
    ('cat_ta_falda_8', 'FALDA', '8', '8', 2),
    ('cat_ta_falda_10', 'FALDA', '10', '10', 3),
    ('cat_ta_falda_12', 'FALDA', '12', '12', 4),
    ('cat_ta_falda_14', 'FALDA', '14', '14', 5),
    ('cat_ta_falda_16', 'FALDA', '16', '16', 6),
    ('cat_ta_manga_sol_s', 'MANGA_SOL', 'S', 'S', 1),
    ('cat_ta_manga_sol_m', 'MANGA_SOL', 'M', 'M', 2),
    ('cat_ta_manga_sol_l', 'MANGA_SOL', 'L', 'L', 3),
    ('cat_ta_manga_sol_xl', 'MANGA_SOL', 'XL', 'XL', 4),
    ('cat_ta_manga_sol_xxl', 'MANGA_SOL', 'XXL', 'XXL', 5),
    ('cat_ta_manga_sol_xxxl', 'MANGA_SOL', 'XXXL', 'XXXL', 6)
) AS v(id, producto, codigo, etiqueta, orden)
JOIN "TipoProducto" t ON t.codigo = v.producto
ON CONFLICT ("tipoProductoId", codigo) DO NOTHING;

-- Atributos (solo TELA es obligatorio y crítico para producción)
INSERT INTO "Atributo" (id, codigo, nombre, obligatorio, "criticoProduccion", orden)
VALUES
    ('cat_at_tela', 'TELA', 'Tela', true, true, 1),
    ('cat_at_tela_short', 'TELA_SHORT', 'Tela del short', false, false, 2),
    ('cat_at_cuello', 'CUELLO', 'Cuello', false, false, 3),
    ('cat_at_acabado', 'ACABADO', 'Acabado', false, false, 4),
    ('cat_at_manga', 'MANGA', 'Manga', false, false, 5),
    ('cat_at_corte', 'CORTE', 'Corte', false, false, 6),
    ('cat_at_rib_cuello', 'RIB_CUELLO', 'Rib en cuello', false, false, 7),
    ('cat_at_rib_mangas', 'RIB_MANGAS', 'Rib en mangas', false, false, 8)
ON CONFLICT (codigo) DO NOTHING;

-- Valores de cada atributo
INSERT INTO "ValorAtributo" (id, "atributoId", codigo, etiqueta, orden)
SELECT v.id, a.id, v.codigo, v.etiqueta, v.orden
FROM (VALUES
    ('cat_va_tela_dry_fit', 'TELA', 'DRY_FIT', 'Dry Fit', 1),
    ('cat_va_tela_win_fresh', 'TELA', 'WIN_FRESH', 'Win Fresh', 2),
    ('cat_va_tela_marathon', 'TELA', 'MARATHON', 'Marathon', 3),
    ('cat_va_tela_puma', 'TELA', 'PUMA', 'Puma', 4),
    ('cat_va_tela_palmeira', 'TELA', 'PALMEIRA', 'Palmeira', 5),
    ('cat_va_tela_hexagonal', 'TELA', 'HEXAGONAL', 'Hexagonal', 6),
    ('cat_va_tela_labrada', 'TELA', 'LABRADA', 'Labrada', 7),
    ('cat_va_tela_nova_sin_forro', 'TELA', 'NOVA_SIN_FORRO', 'Nova sin forro', 8),
    ('cat_va_tela_short_dry_fit', 'TELA_SHORT', 'DRY_FIT', 'Dry Fit', 1),
    ('cat_va_tela_short_win_fresh', 'TELA_SHORT', 'WIN_FRESH', 'Win Fresh', 2),
    ('cat_va_tela_short_marathon', 'TELA_SHORT', 'MARATHON', 'Marathon', 3),
    ('cat_va_tela_short_puma', 'TELA_SHORT', 'PUMA', 'Puma', 4),
    ('cat_va_tela_short_palmeira', 'TELA_SHORT', 'PALMEIRA', 'Palmeira', 5),
    ('cat_va_tela_short_hexagonal', 'TELA_SHORT', 'HEXAGONAL', 'Hexagonal', 6),
    ('cat_va_tela_short_labrada', 'TELA_SHORT', 'LABRADA', 'Labrada', 7),
    ('cat_va_tela_short_nova_sin_forro', 'TELA_SHORT', 'NOVA_SIN_FORRO', 'Nova sin forro', 8),
    ('cat_va_cuello_redondo', 'CUELLO', 'REDONDO', 'Redondo', 1),
    ('cat_va_cuello_redondo_cruzado', 'CUELLO', 'REDONDO_CRUZADO', 'Redondo cruzado', 2),
    ('cat_va_cuello_v', 'CUELLO', 'V', 'V', 3),
    ('cat_va_cuello_v_cruzado', 'CUELLO', 'V_CRUZADO', 'V cruzado', 4),
    ('cat_va_cuello_camisero', 'CUELLO', 'CAMISERO', 'Camisero', 5),
    ('cat_va_acabado_sublimado', 'ACABADO', 'SUBLIMADO', 'Sublimado', 1),
    ('cat_va_acabado_ninguno', 'ACABADO', 'NINGUNO', 'Ninguno', 2),
    ('cat_va_acabado_termosellado', 'ACABADO', 'TERMOSELLADO', 'Termosellado', 3),
    ('cat_va_acabado_bordado', 'ACABADO', 'BORDADO', 'Bordado', 4),
    ('cat_va_acabado_dtf', 'ACABADO', 'DTF', 'DTF', 5),
    ('cat_va_acabado_vinil', 'ACABADO', 'VINIL', 'Vinil', 6),
    ('cat_va_acabado_parche', 'ACABADO', 'PARCHE', 'Parche', 7),
    ('cat_va_manga_corta', 'MANGA', 'CORTA', 'Corta', 1),
    ('cat_va_manga_larga', 'MANGA', 'LARGA', 'Larga', 2),
    ('cat_va_corte_recto', 'CORTE', 'RECTO', 'Recto', 1),
    ('cat_va_corte_entallado', 'CORTE', 'ENTALLADO', 'Entallado', 2),
    ('cat_va_corte_princesa', 'CORTE', 'PRINCESA', 'Princesa', 3),
    ('cat_va_rib_cuello_si', 'RIB_CUELLO', 'SI', 'Sí', 1),
    ('cat_va_rib_cuello_no', 'RIB_CUELLO', 'NO', 'No', 2),
    ('cat_va_rib_mangas_si', 'RIB_MANGAS', 'SI', 'Sí', 1),
    ('cat_va_rib_mangas_no', 'RIB_MANGAS', 'NO', 'No', 2)
) AS v(id, atributo, codigo, etiqueta, orden)
JOIN "Atributo" a ON a.codigo = v.atributo
ON CONFLICT ("atributoId", codigo) DO NOTHING;

-- Ubicaciones de estampado
INSERT INTO "UbicacionPersonalizacion" (id, codigo, nombre, orden)
VALUES
    ('cat_ub_pecho_delantero', 'PECHO_DELANTERO', 'Pecho / delantero', 1),
    ('cat_ub_espalda', 'ESPALDA', 'Espalda', 2),
    ('cat_ub_cuello_delantero', 'CUELLO_DELANTERO', 'Cuello delantero', 3),
    ('cat_ub_cuello_posterior', 'CUELLO_POSTERIOR', 'Cuello posterior', 4),
    ('cat_ub_manga_izquierda', 'MANGA_IZQUIERDA', 'Manga izquierda', 5),
    ('cat_ub_manga_derecha', 'MANGA_DERECHA', 'Manga derecha', 6),
    ('cat_ub_short_delantero', 'SHORT_DELANTERO', 'Short delantero', 7),
    ('cat_ub_short_posterior', 'SHORT_POSTERIOR', 'Short posterior', 8)
ON CONFLICT (codigo) DO NOTHING;

-- En qué productos se puede usar cada ubicación
INSERT INTO "UbicacionTipoProducto" ("ubicacionId", "tipoProductoId")
SELECT u.id, t.id
FROM (VALUES
    ('PECHO_DELANTERO', 'CAMISETA'),
    ('PECHO_DELANTERO', 'CAMISETA_SHORT'),
    ('PECHO_DELANTERO', 'KIT_COMPLETO'),
    ('ESPALDA', 'CAMISETA'),
    ('ESPALDA', 'CAMISETA_SHORT'),
    ('ESPALDA', 'KIT_COMPLETO'),
    ('CUELLO_DELANTERO', 'CAMISETA'),
    ('CUELLO_DELANTERO', 'CAMISETA_SHORT'),
    ('CUELLO_DELANTERO', 'KIT_COMPLETO'),
    ('CUELLO_POSTERIOR', 'CAMISETA'),
    ('CUELLO_POSTERIOR', 'CAMISETA_SHORT'),
    ('CUELLO_POSTERIOR', 'KIT_COMPLETO'),
    ('MANGA_IZQUIERDA', 'CAMISETA'),
    ('MANGA_IZQUIERDA', 'CAMISETA_SHORT'),
    ('MANGA_IZQUIERDA', 'KIT_COMPLETO'),
    ('MANGA_DERECHA', 'CAMISETA'),
    ('MANGA_DERECHA', 'CAMISETA_SHORT'),
    ('MANGA_DERECHA', 'KIT_COMPLETO'),
    ('SHORT_DELANTERO', 'CAMISETA_SHORT'),
    ('SHORT_DELANTERO', 'KIT_COMPLETO'),
    ('SHORT_DELANTERO', 'SHORT'),
    ('SHORT_POSTERIOR', 'CAMISETA_SHORT'),
    ('SHORT_POSTERIOR', 'KIT_COMPLETO'),
    ('SHORT_POSTERIOR', 'SHORT')
) AS v(ubicacion, producto)
JOIN "UbicacionPersonalizacion" u ON u.codigo = v.ubicacion
JOIN "TipoProducto" t ON t.codigo = v.producto
ON CONFLICT DO NOTHING;

-- Tarifas vigentes (no se inserta una tarifa si ya hay una vigente del mismo tipo y concepto)
INSERT INTO "Tarifa" (id, tipo, concepto, valor, base, nota)
SELECT v.id, v.tipo::"TipoTarifa", v.concepto, v.valor, v.base::"BaseTarifa", v.nota
FROM (VALUES
    ('cat_tf_producto_camiseta', 'PRODUCTO', 'CAMISETA', 30, 'PRENDA', 'Camiseta jugador (PRECIOS.md, 2026-11-05)'),
    ('cat_tf_producto_camiseta_short', 'PRODUCTO', 'CAMISETA_SHORT', 45, 'PRENDA', 'Camiseta + short; no incluye medias (S/45 según el Excel de ventas, D-33)'),
    ('cat_tf_producto_kit_completo', 'PRODUCTO', 'KIT_COMPLETO', 50, 'PRENDA', 'Conjunto completo jugador: camiseta + short + medias (PRECIOS.md, 2026-11-05)'),
    ('cat_tf_producto_short', 'PRODUCTO', 'SHORT', 15, 'PRENDA', 'Short solo'),
    ('cat_tf_producto_medias', 'PRODUCTO', 'MEDIAS', 5, 'PRENDA', 'Medias'),
    ('cat_tf_producto_falda', 'PRODUCTO', 'FALDA', 30, 'PRENDA', 'Falda deportiva (PRECIOS.md, 2026-11-05)'),
    ('cat_tf_producto_manga_sol', 'PRODUCTO', 'MANGA_SOL', 10, 'PRENDA', 'Manga para el sol, S/10 el par (D-41)'),
    ('cat_tf_talla_xl', 'TALLA', 'XL', 3, 'PRENDA', 'Recargo por talla'),
    ('cat_tf_talla_xxl', 'TALLA', 'XXL', 6, 'PRENDA', 'Recargo por talla'),
    ('cat_tf_talla_xxxl', 'TALLA', 'XXXL', 10, 'PRENDA', 'Recargo por talla; S/10 para todos los productos (D-41)'),
    ('cat_tf_tela_marathon', 'TELA', 'MARATHON', 5, 'CAMISETA', '+S/5 por camiseta'),
    ('cat_tf_tela_puma', 'TELA', 'PUMA', 5, 'CAMISETA', '+S/5 por camiseta'),
    ('cat_tf_tela_palmeira', 'TELA', 'PALMEIRA', 5, 'CAMISETA', '+S/5 por camiseta'),
    ('cat_tf_tela_hexagonal', 'TELA', 'HEXAGONAL', 5, 'PRENDA', '+S/5 por conjunto'),
    ('cat_tf_tela_labrada', 'TELA', 'LABRADA', 10, 'PRENDA', '+S/10 por prenda'),
    ('cat_tf_tela_nova_sin_forro', 'TELA', 'NOVA_SIN_FORRO', 5, 'PRENDA', 'Tela Nova +S/5 (PRECIOS.md, 2026-11-05)'),
    ('cat_tf_cuello_camisero', 'CUELLO', 'CAMISERO', 10, 'CAMISETA', '+S/10 por camiseta'),
    ('cat_tf_acabado_termosellado', 'ACABADO', 'TERMOSELLADO', 7, 'PRENDA', 'Insignia termosellada (PRECIOS.md); no se calcula solo todavía'),
    ('cat_tf_acabado_bordado', 'ACABADO', 'BORDADO', 5, 'PRENDA', 'Recargo de acabado; no se calcula solo todavía'),
    ('cat_tf_acabado_dtf', 'ACABADO', 'DTF', 10, 'PRENDA', 'DTF / vinil (PRECIOS.md); no se calcula solo todavía'),
    ('cat_tf_acabado_vinil', 'ACABADO', 'VINIL', 10, 'PRENDA', 'DTF / vinil (PRECIOS.md); no se calcula solo todavía'),
    ('cat_tf_acabado_parche', 'ACABADO', 'PARCHE', 5, 'PRENDA', 'Recargo de acabado; no se calcula solo todavía'),
    ('cat_tf_adicional_banderola', 'ADICIONAL', 'BANDEROLA', 20, 'PRENDA', 'S/20 por metro lineal, S/0.20 por cm sin redondear (D-43); se agrega a mano como ítem, la cantidad son los metros'),
    ('cat_tf_adicional_cinta_capitan', 'ADICIONAL', 'CINTA_CAPITAN', 45, 'PRENDA', 'Cinta de capitán sin regalo, S/45 (D-43)'),
    ('cat_tf_adicional_arquero_camiseta', 'ADICIONAL', 'ARQUERO_CAMISETA', 5, 'PRENDA', 'Recargo por camiseta de arquero manga larga (PRECIOS.md): S/35 frente a S/30 del jugador'),
    ('cat_tf_adicional_arquero_camiseta_short', 'ADICIONAL', 'ARQUERO_CAMISETA_SHORT', 15, 'PRENDA', 'Recargo por conjunto de arquero (D-33): S/60 frente a S/45 del jugador'),
    ('cat_tf_adicional_arquero_kit_completo', 'ADICIONAL', 'ARQUERO_KIT_COMPLETO', 10, 'PRENDA', 'Conjunto arquero con medias (PRECIOS.md): S/60 frente a S/50 del jugador'),
    ('cat_tf_adicional_obsequio', 'ADICIONAL', 'OBSEQUIO', 0, 'PRENDA', 'Prenda de obsequio: precio 0 por defecto (D-33); editable en el borrador'),
    ('cat_tf_adicional_muestra', 'ADICIONAL', 'MUESTRA', 0, 'PRENDA', 'Prenda de muestra: precio 0 por defecto (D-33); editable en el borrador')
) AS v(id, tipo, concepto, valor, base, nota)
WHERE NOT EXISTS (
  SELECT 1 FROM "Tarifa" x
  WHERE x.tipo = v.tipo::"TipoTarifa" AND x.concepto = v.concepto AND x.activo AND x."vigenteHasta" IS NULL
);

COMMIT;

-- Revisión: ejecute estas consultas después para comprobar el resultado.
-- SELECT codigo, nombre, "cantidadCamisetas" AS camisetas, "cantidadShorts" AS shorts, "cantidadParesMedias" AS medias, "cantidadFaldas" AS faldas, activo FROM "TipoProducto" ORDER BY orden;
-- SELECT t.codigo AS producto, count(*) AS tallas FROM "TallaCatalogo" c JOIN "TipoProducto" t ON t.id = c."tipoProductoId" GROUP BY t.codigo ORDER BY t.codigo;
-- SELECT a.codigo, a.obligatorio, a."criticoProduccion", count(v.id) AS valores FROM "Atributo" a LEFT JOIN "ValorAtributo" v ON v."atributoId" = a.id GROUP BY a.id ORDER BY a.orden;
-- SELECT tipo, concepto, valor, base, activo FROM "Tarifa" WHERE "vigenteHasta" IS NULL ORDER BY tipo, concepto;
