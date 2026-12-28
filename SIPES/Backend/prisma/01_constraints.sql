-- SIPES v0.3 - restricciones PostgreSQL complementarias a schema.prisma.
-- IMPORTANTE: este archivo NO es una migración y no debe ejecutarse todavía.
-- Está diseñado para incorporarse a una migración futura, después de crear las tablas.
--
-- Este archivo es el índice: el SQL está repartido en prisma/constraints/ para que ningún archivo pase de mil líneas.
-- Se incluyen en este orden con psql (\ir resuelve las rutas desde este directorio). Un cambio de esquema nuevo va en una
-- migración y su resultado acumulado se agrega a la parte que corresponda; solo se crea una parte nueva si ninguna encaja.

BEGIN;

\ir constraints/01_checks_e_indices.sql
\ir constraints/02_funciones_herencia_y_compatibilidad.sql
\ir constraints/03_candados_y_cierres.sql
\ir constraints/04_proformas_pagos_y_cierre_comercial.sql
\ir constraints/05_estados_nesting_y_permisos.sql
\ir constraints/06_ajustes_de_migraciones_bk1_a_preparacion.sql

COMMIT;

-- Fuera de la transacción, como estaban en el archivo original.
\ir constraints/07_entrega_costos_regalos_y_banderolas.sql
