import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// Con SIPES_FLUJO_CONTRATO_SALIDA se verifica el recorrido completo (BK1, BK2 y BK3) que graba
// flujo-completo.ts; en ese modo solo se exigen las respuestas exitosas, porque el recorrido
// incluye muchas llamadas rechazadas a propósito.
const CARPETA_FLUJO = process.env.SIPES_FLUJO_CONTRATO_SALIDA;
const SOLO_EXITOS = Boolean(CARPETA_FLUJO);
const CARPETA = CARPETA_FLUJO ?? process.env.SIPES_CONTRATO_SALIDA ?? path.join(os.tmpdir(), 'sipes-contrato-bk1');
const openapi = JSON.parse(fs.readFileSync(path.join(CARPETA, CARPETA_FLUJO ? 'openapi.json' : 'openapi-bk1.json'), 'utf8'));
const ejemplos: any[] = JSON.parse(fs.readFileSync(path.join(CARPETA, 'ejemplos.json'), 'utf8'));

function resolver(esquema: any): any {
  if (esquema && esquema.$ref) {
    const nombre = esquema.$ref.split('/').pop();
    return openapi.components.schemas[nombre];
  }
  if (esquema?.allOf?.length === 1) {
    const base = resolver(esquema.allOf[0]);
    return { ...base, nullable: esquema.nullable ?? base.nullable, description: esquema.description ?? base.description };
  }
  return esquema;
}

function validar(esquemaOriginal: any, valor: any, ruta: string, errores: string[], exigirTodo: boolean): void {
  const esquema = resolver(esquemaOriginal);
  if (!esquema) return;

  if (valor === null) {
    const admiteNulo = esquema.nullable === true || (esquema.oneOf ?? []).some((alternativa: any) => alternativa.type === 'null');
    if (!admiteNulo) errores.push(`${ruta}: es null pero el contrato no lo permite`);
    return;
  }

  if (esquema.oneOf) {
    const intentos = esquema.oneOf.map((alternativa: any) => {
      const parcial: string[] = [];
      validar(alternativa, valor, ruta, parcial, exigirTodo);
      return parcial;
    });
    if (!intentos.some((parcial: string[]) => parcial.length === 0)) errores.push(`${ruta}: no coincide con ninguna alternativa`);
    return;
  }

  if (esquema.enum && !esquema.enum.includes(valor)) {
    errores.push(`${ruta}: valor ${JSON.stringify(valor)} fuera de la enumeración`);
  }

  switch (esquema.type) {
    case 'string':
      if (typeof valor !== 'string') errores.push(`${ruta}: se esperaba string`);
      break;
    case 'number':
    case 'integer':
      if (typeof valor !== 'number') errores.push(`${ruta}: se esperaba número`);
      break;
    case 'boolean':
      if (typeof valor !== 'boolean') errores.push(`${ruta}: se esperaba booleano`);
      break;
    case 'array':
      if (!Array.isArray(valor)) {
        errores.push(`${ruta}: se esperaba arreglo`);
      } else {
        valor.forEach((elemento, indice) => validar(esquema.items, elemento, `${ruta}[${indice}]`, errores, exigirTodo));
      }
      break;
    case 'object':
    case undefined: {
      if (esquema.properties) {
        if (typeof valor !== 'object' || Array.isArray(valor)) {
          errores.push(`${ruta}: se esperaba objeto`);
          break;
        }
        const requeridos: string[] = esquema.required ?? [];
        for (const clave of requeridos) {
          if (!(clave in valor)) errores.push(`${ruta}.${clave}: falta un campo obligatorio`);
        }
        for (const clave of Object.keys(valor)) {
          if (!(clave in esquema.properties)) errores.push(`${ruta}.${clave}: campo no documentado en el contrato`);
          else validar(esquema.properties[clave], valor[clave], `${ruta}.${clave}`, errores, exigirTodo);
        }
      }
      break;
    }
  }
}

const errores: string[] = [];
let comprobadas = 0;

for (const ejemplo of ejemplos) {
  if (SOLO_EXITOS && ejemplo.estado >= 400) continue;
  const ruta = ejemplo.plantilla.replace(/:([A-Za-z]+)/g, '{$1}');
  const operacion = openapi.paths[ruta]?.[ejemplo.metodo.toLowerCase()];
  if (!operacion) {
    errores.push(`${ejemplo.id}: la operación ${ejemplo.metodo} ${ruta} no existe en el contrato`);
    continue;
  }

  const respuestaContrato = operacion.responses?.[String(ejemplo.estado)];
  if (!respuestaContrato) {
    errores.push(`${ejemplo.id}: el contrato no documenta la respuesta ${ejemplo.estado}`);
    continue;
  }
  const esquemaRespuesta = respuestaContrato.content?.['application/json']?.schema;
  if (esquemaRespuesta && ejemplo.respuesta !== null) {
    validar(esquemaRespuesta, ejemplo.respuesta, `${ejemplo.id} respuesta`, errores, true);
  }

  const esquemaSolicitud = operacion.requestBody?.content?.['application/json']?.schema;
  if (ejemplo.estado < 400 && esquemaSolicitud && ejemplo.solicitud !== null) {
    validar(esquemaSolicitud, ejemplo.solicitud, `${ejemplo.id} solicitud`, errores, false);
  }
  comprobadas++;
}

// Política de la API (D-18) y cobertura, solo para el recorrido completo: se comprueba sobre todas las respuestas exitosas.
if (SOLO_EXITOS) {
  const PROHIBIDOS = new Set([
    'creadoPorId', 'registradoPorId', 'emitidaPorId', 'confirmadaPorId', 'enviadoPorId', 'revisadoPorId', 'iniciadoPorId',
    'finalizadoPorId', 'solicitadoPorId', 'atendidoPorId', 'creadoPorUsuarioId', 'creadoPorEnlaceId', 'actualizadoEn',
    'passwordHash', 'tokenHash', 'hashContenido',
  ]);
  const DINERO = new Set(['subtotal', 'monto', 'precioUnitario', 'valorTarifaCongelado', 'montoAdelantoRequerido', 'porcentajeAdelanto', 'pagado', 'saldo', 'valor']);
  const FECHA_UTC = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

  const revisar = (id: string, valor: any, clave: string) => {
    if (Array.isArray(valor)) return valor.forEach((elemento) => revisar(id, elemento, clave));
    if (valor && typeof valor === 'object') {
      for (const [campo, interno] of Object.entries(valor)) {
        if (PROHIBIDOS.has(campo)) errores.push(`${id}: la respuesta expone el campo interno "${campo}"`);
        revisar(id, interno, campo);
      }
      return;
    }
    if (typeof valor === 'string') {
      if (valor.startsWith('storage://')) errores.push(`${id}: "${clave}" expone una referencia privada de almacenamiento`);
      if (DINERO.has(clave) && !/^-?\d+\.\d{2}$/.test(valor)) errores.push(`${id}: "${clave}" = ${valor} no tiene dos decimales`);
      if (/(En|Hasta|Desde|Pago)$/.test(clave) && valor && !FECHA_UTC.test(valor)) errores.push(`${id}: "${clave}" = ${valor} no es ISO 8601 en UTC`);
    }
    if (typeof valor === 'number' && DINERO.has(clave)) errores.push(`${id}: "${clave}" es un número y debe ser texto con dos decimales`);
  };
  for (const ejemplo of ejemplos) if (ejemplo.estado < 400) revisar(ejemplo.id, ejemplo.respuesta, '');

  // Toda operación fuera de BK1 (que tiene su propio contrato) debe tener al menos una respuesta exitosa en el recorrido.
  const BK1 = /^(Auth|Cliente|Catalogo|Tarifa|TipoProducto|Pedido|Bloque)/;
  const conExito = new Set(ejemplos.filter((e) => e.estado < 400).map((e) => `${e.metodo.toUpperCase()} ${e.plantilla}`));
  for (const [ruta, operaciones] of Object.entries<any>(openapi.paths)) {
    for (const [metodo, operacion] of Object.entries<any>(operaciones)) {
      if (BK1.test(String(operacion.operationId ?? '').split('_')[0])) continue;
      const clave = `${metodo.toUpperCase()} ${ruta.replace(/\{(\w+)\}/g, ':$1')}`;
      if (!conExito.has(clave)) errores.push(`${clave}: ninguna llamada exitosa del recorrido la cubre; agréguela a flujo-completo.ts`);
    }
  }
}

if (errores.length > 0) {
  console.error(`El contrato no coincide con las respuestas reales (${errores.length} diferencias):`);
  for (const error of errores) console.error(' - ' + error);
  process.exit(1);
}
console.log(`Contrato verificado: ${comprobadas} llamadas coinciden con el OpenAPI (campos, tipos, nulos y enumeraciones).`);
