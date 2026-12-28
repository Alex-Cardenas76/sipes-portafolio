WITH por_diseno AS (
  SELECT p."grupoId", vcd."valorAtributoId" AS valor_id, count(*) AS prendas
  FROM "Prenda" p
  JOIN "ConfiguracionDiseno" cd ON cd."disenoId" = p."disenoId"
  JOIN "ValorConfiguracionDiseno" vcd ON vcd."configuracionDisenoId" = cd.id
  JOIN "Atributo" a ON a.id = vcd."atributoId" AND UPPER(a.codigo) = 'CORTE'
  JOIN "ValorAtributo" v ON v.id = vcd."valorAtributoId" AND v.activo
  GROUP BY p."grupoId", vcd."valorAtributoId"
), elegido AS (
  SELECT DISTINCT ON ("grupoId") "grupoId", valor_id
  FROM por_diseno
  ORDER BY "grupoId", prendas DESC, valor_id
)
SELECT
  count(*) AS grupos_totales,
  count(e."grupoId") AS se_rellenan_desde_el_diseno,
  count(*) - count(e."grupoId") AS se_rellenan_con_recto,
  EXISTS (
    SELECT 1 FROM "ValorAtributo" v JOIN "Atributo" a ON a.id = v."atributoId"
    WHERE UPPER(a.codigo) = 'CORTE' AND UPPER(v.codigo) = 'RECTO'
  ) AS existe_valor_recto
FROM "Grupo" g
LEFT JOIN elegido e ON e."grupoId" = g.id;
