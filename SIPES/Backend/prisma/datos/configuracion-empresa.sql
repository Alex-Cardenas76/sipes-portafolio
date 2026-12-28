INSERT INTO "ConfiguracionEmpresa" (
  "id", "razonSocial", "numeroCuenta", "cci", "telefono", "instagram",
  "servicioPorDefecto", "tiempoEntrega", "inicioProyecto", "igvPorcentaje", "igvIncluido", "actualizadoPorId"
)
VALUES (
  'unica',
  'GRAN CARTEL SAC',
  '044-8814517',
  '009 230 200448814517 48',
  '+51 945 229 850',
  '@sublitex.pe',
  'Diseño y confección de camisetas personalizadas',
  '7 días hábiles',
  'Una vez confirmado el anticipo',
  18,
  FALSE,
  (SELECT "id" FROM "Usuario" WHERE "email" = 'sistema@sublitex.com')
)
ON CONFLICT ("id") DO UPDATE SET
  "razonSocial" = EXCLUDED."razonSocial",
  "numeroCuenta" = EXCLUDED."numeroCuenta",
  "cci" = EXCLUDED."cci",
  "telefono" = EXCLUDED."telefono",
  "instagram" = EXCLUDED."instagram",
  "servicioPorDefecto" = EXCLUDED."servicioPorDefecto",
  "tiempoEntrega" = EXCLUDED."tiempoEntrega",
  "inicioProyecto" = EXCLUDED."inicioProyecto",
  "igvPorcentaje" = EXCLUDED."igvPorcentaje",
  "igvIncluido" = EXCLUDED."igvIncluido",
  "actualizadoPorId" = EXCLUDED."actualizadoPorId",
  "actualizadoEn" = CURRENT_TIMESTAMP;
