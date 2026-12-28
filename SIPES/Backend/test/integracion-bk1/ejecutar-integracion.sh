#!/usr/bin/env bash
set -euo pipefail

: "${PGADMIN_URL:?URL de administración (base postgres) de un servidor desechable}"
: "${PGPLANTILLA:?Nombre de la base ya migrada que sirve de plantilla}"
: "${PGHOST_PRUEBA:=localhost}"
: "${PGPORT_PRUEBA:=5432}"
: "${PGUSUARIO_DUENO:?Usuario propietario de la base}"
: "${PGCLAVE_DUENO:?Clave del propietario}"

# SIPES_FLUJO_CONTRATO_SALIDA indica dónde guardar los ejemplos y el OpenAPI del recorrido completo. Solo se usa en el
# último paso: se guarda aparte y se retira del entorno para que no altere los pasos anteriores (verificar-contrato
# cambia de modo si la ve). Las demás variables SIPES_* las define este script y se limpian por la misma razón.
DESTINO_FLUJO="${SIPES_FLUJO_CONTRATO_SALIDA:-}"
unset SIPES_FLUJO_CONTRATO_SALIDA SIPES_RAIZ_CODIGO SIPES_MATRIZ_SALIDA SIPES_CONTRATO_SALIDA

BASE_PRUEBA=sipes_integracion
CLAVE_APP=clave_solo_para_pruebas
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"

psql "$PGADMIN_URL" -v ON_ERROR_STOP=1 -q -c "ALTER ROLE sipes_app LOGIN PASSWORD '$CLAVE_APP'"

export SIPES_TEST_URL_DUENO="postgresql://${PGUSUARIO_DUENO}:${PGCLAVE_DUENO}@${PGHOST_PRUEBA}:${PGPORT_PRUEBA}/${BASE_PRUEBA}"
export SIPES_TEST_URL_APP="postgresql://sipes_app:${CLAVE_APP}@${PGHOST_PRUEBA}:${PGPORT_PRUEBA}/${BASE_PRUEBA}"
export NODE_PATH="$RAIZ/node_modules"

reiniciar() {
  psql "$PGADMIN_URL" -v ON_ERROR_STOP=1 -q \
    -c "DROP DATABASE IF EXISTS ${BASE_PRUEBA} WITH (FORCE)" \
    -c "CREATE DATABASE ${BASE_PRUEBA} TEMPLATE ${PGPLANTILLA}" \
    -c "ALTER DATABASE ${BASE_PRUEBA} SET timezone TO 'UTC'"
}

ejecutar() {
  echo "=== $1"
  reiniciar
  (cd "$RAIZ" && npx ts-node --transpile-only -P tsconfig.json "test/integracion-bk1/$1.ts")
}

export SIPES_CONTRATO_SALIDA="$(mktemp -d)"

ejecutar integracion-bk1
ejecutar flujo-completo
ejecutar matriz-roles
ejecutar cargar-catalogos
ejecutar contrato-http
ejecutar verificar-contrato

# Contrato de todo el recorrido (BK1, BK2 y BK3): se ejecuta sobre el código compilado (npm run build)
# porque el plugin de Swagger, que documenta los campos de los DTO, solo actúa al compilar.
echo "=== contrato completo del recorrido (dist)"
if [ ! -f "$RAIZ/dist/main.js" ]; then echo "Falta Backend/dist: ejecute npm run build antes."; exit 1; fi
export SIPES_FLUJO_CONTRATO_SALIDA="${DESTINO_FLUJO:-$(mktemp -d)}"
mkdir -p "$SIPES_FLUJO_CONTRATO_SALIDA"
echo "Ejemplos y OpenAPI del recorrido en: $SIPES_FLUJO_CONTRATO_SALIDA"
SIPES_RAIZ_CODIGO=dist ejecutar flujo-completo
(cd "$RAIZ" && npx ts-node --transpile-only -P tsconfig.json test/integracion-bk1/verificar-contrato.ts)
