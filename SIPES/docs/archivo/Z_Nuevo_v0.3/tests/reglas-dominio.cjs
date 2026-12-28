const ESTADOS = Object.freeze([
  'BORRADOR',
  'EN_CONFIGURACION',
  'EN_RECOLECCION',
  'EN_REVISION',
  'EN_DISENO',
  'COLA_PRODUCCION',
  'EN_PRODUCCION',
  'LISTO_PARA_ENTREGA',
  'ENTREGADO',
  'CANCELADO',
]);

const FLUJO_NORMAL = Object.freeze({
  BORRADOR: 'EN_CONFIGURACION',
  EN_CONFIGURACION: 'EN_RECOLECCION',
  EN_RECOLECCION: 'EN_REVISION',
  EN_REVISION: 'EN_DISENO',
  EN_DISENO: 'COLA_PRODUCCION',
  COLA_PRODUCCION: 'EN_PRODUCCION',
  EN_PRODUCCION: 'LISTO_PARA_ENTREGA',
  LISTO_PARA_ENTREGA: 'ENTREGADO',
});

const ESTADOS_CANCELABLES = new Set([
  'BORRADOR',
  'EN_CONFIGURACION',
  'EN_RECOLECCION',
  'EN_REVISION',
]);

const ROLES_CANCELACION = new Set(['RECEPCIONISTA', 'ADMINISTRADOR']);
const ESTADOS_BLOQUEADOS = new Set([
  'EN_PRODUCCION',
  'LISTO_PARA_ENTREGA',
  'ENTREGADO',
  'CANCELADO',
]);

const SIETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

function puedeAvanzarNormalmente(desde, hacia) {
  return FLUJO_NORMAL[desde] === hacia;
}

function destinoReapertura(estadoActual) {
  if (estadoActual === 'EN_REVISION') return 'EN_RECOLECCION';
  if (estadoActual === 'COLA_PRODUCCION') return 'EN_DISENO';
  if (estadoActual === 'EN_DISENO') return 'EN_DISENO';
  return null;
}

function puedeCancelar(estado, rol) {
  return ESTADOS_CANCELABLES.has(estado) && ROLES_CANCELACION.has(rol);
}

function permiteCambiosOperativos(estado) {
  return !ESTADOS_BLOQUEADOS.has(estado);
}

function calcularExpiracionEnlace(creadoEn) {
  return new Date(creadoEn.getTime() + SIETE_DIAS_MS);
}

function renovarEnlace(enlaceAnterior, creadoEn) {
  return {
    anterior: { ...enlaceAnterior, revocadoEn: new Date(creadoEn) },
    nuevo: {
      creadoEn: new Date(creadoEn),
      expiraEn: calcularExpiracionEnlace(creadoEn),
      revocadoEn: null,
      renovadoDesdeId: enlaceAnterior.id,
    },
  };
}

function versionVisualAprobable(version) {
  return Boolean(version?.imagenUrl);
}

function cmykCompleto(color) {
  const valores = [color?.c, color?.m, color?.y, color?.k];
  return valores.every((valor) => Number.isFinite(valor) && valor >= 0 && valor <= 100);
}

function colorCompleto(color) {
  return /^#[0-9A-F]{6}$/i.test(color?.hex ?? '') && cmykCompleto(color);
}

function disenoCerrable(diseno) {
  return Boolean(diseno?.versionAprobadaId)
    && Array.isArray(diseno?.tiposProductoPermitidos)
    && diseno.tiposProductoPermitidos.length > 0
    && Array.isArray(diseno?.colores)
    && diseno.colores.length > 0
    && diseno.colores.every(colorCompleto);
}

function disenoCompatibleConProducto(diseno, tipoProductoId) {
  return diseno?.tiposProductoPermitidos?.includes(tipoProductoId) === true;
}

function puedeActivarProforma(subtotal, totalPagadoPedido) {
  return subtotal >= totalPagadoPedido;
}

function snapshotsVigentes(referencias, vigentes) {
  return referencias?.disenoId === vigentes?.disenoId
    && referencias?.listaId === vigentes?.listaId;
}

function proformaEmitible({ estado, subtotal, items, referencias, vigentes, pdfGeneradoUrl, emitidaPorId }) {
  const totalItems = Array.isArray(items)
    ? items.reduce((total, item) => total + item.subtotal, 0)
    : NaN;
  return estado === 'BORRADOR'
    && Number.isFinite(subtotal)
    && Math.abs(totalItems - subtotal) < 0.001
    && snapshotsVigentes(referencias, vigentes)
    && typeof pdfGeneradoUrl === 'string'
    && pdfGeneradoUrl.length > 0
    && typeof emitidaPorId === 'string'
    && emitidaPorId.length > 0;
}

function montoAdelanto(subtotal, porcentajeAdelanto) {
  return Math.round(subtotal * porcentajeAdelanto) / 100;
}

function adelantoCumplido(subtotal, porcentajeAdelanto, totalPagadoPedido) {
  return totalPagadoPedido >= montoAdelanto(subtotal, porcentajeAdelanto);
}

// R-K01 y R-K02 (migración 20261026000001): el envío exige seis datos; el correo y la dirección son opcionales,
// y el recojo en local exige que los ocho campos permanezcan vacíos.
function datosEntregaValidos(datos) {
  if (datos?.modalidad === 'RECOJO_EN_LOCAL') {
    return ['nombreCompleto', 'dni', 'celular', 'ciudad', 'agencia', 'referencia', 'correo', 'direccion']
      .every((campo) => datos[campo] == null || datos[campo] === '');
  }
  if (!['ENVIO_LOCAL', 'ENVIO_PROVINCIA'].includes(datos?.modalidad)) return false;
  return ['nombreCompleto', 'dni', 'celular', 'ciudad', 'agencia', 'referencia']
    .every((campo) => typeof datos[campo] === 'string' && datos[campo].trim().length > 0);
}

function comercialCerrable({ estadoPedido, proformaFirmada, subtotal, totalPagadoPedido, datosEntrega }) {
  return ['EN_PRODUCCION', 'LISTO_PARA_ENTREGA'].includes(estadoPedido)
    && proformaFirmada === true
    && totalPagadoPedido >= subtotal
    && datosEntregaValidos(datosEntrega);
}

function preparacionCubreDisenos(disenoIdsUsados, detalles) {
  if (!Array.isArray(disenoIdsUsados) || !Array.isArray(detalles)) return false;
  const usados = new Set(disenoIdsUsados);
  const cubiertos = new Set(detalles.map((detalle) => detalle.disenoId));
  const detalleCompleto = detalles.every((detalle) =>
    usados.has(detalle.disenoId)
    && typeof detalle.telaValorId === 'string'
    && detalle.telaValorId.length > 0
    && typeof detalle.imagenPreviewUrl === 'string'
    && detalle.imagenPreviewUrl.length > 0
    && Number.isInteger(detalle.anchoCm)
    && detalle.anchoCm > 0
    && Number.isInteger(detalle.largoCm)
    && detalle.largoCm > 0);
  return detalleCompleto
    && usados.size === cubiertos.size
    && [...usados].every((id) => cubiertos.has(id));
}

function congelarColor(color) {
  return Object.freeze({
    nombreCongelado: color.nombre,
    codigoHexCongelado: color.codigoHex,
    referenciaFisicaCongelada: color.referenciaFisica ?? null,
    cmykCCongelado: color.cmykC,
    cmykMCongelado: color.cmykM,
    cmykYCongelado: color.cmykY,
    cmykKCongelado: color.cmykK,
  });
}

module.exports = {
  ESTADOS,
  SIETE_DIAS_MS,
  puedeAvanzarNormalmente,
  destinoReapertura,
  puedeCancelar,
  permiteCambiosOperativos,
  calcularExpiracionEnlace,
  renovarEnlace,
  versionVisualAprobable,
  colorCompleto,
  disenoCerrable,
  disenoCompatibleConProducto,
  puedeActivarProforma,
  snapshotsVigentes,
  proformaEmitible,
  montoAdelanto,
  adelantoCumplido,
  datosEntregaValidos,
  comercialCerrable,
  preparacionCubreDisenos,
  congelarColor,
};
