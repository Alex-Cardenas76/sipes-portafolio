import { CanalAprobacion, TipoItemProforma } from '@prisma/client';
import { aDinero } from '../../../core/dto/respuestas-comunes';

type Monetario = { toString(): string } | number | string;

export interface EntradaDocumento {
  version: number;
  numeroCotizacion: number | null;
  fecha: Date;
  codigoPedido: string;
  cliente: { nombre: string; documento: string | null };
  items: Array<{
    tipo: TipoItemProforma;
    descripcionCongelada: string;
    cantidad: number;
    precioUnitario: Monetario;
    subtotal: Monetario;
    desglose: unknown;
  }>;
  subtotal: Monetario;
  porcentajeAdelanto: Monetario;
  montoAdelantoRequerido: Monetario;
  canalAprobacion: CanalAprobacion | null;
  empresa: {
    razonSocial: string;
    numeroCuenta: string;
    cci: string;
    telefono: string;
    instagram: string;
    servicioPorDefecto: string;
    tiempoEntrega: string;
    inicioProyecto: string;
    igvPorcentaje: Monetario;
    igvIncluido: boolean;
  };
}

export interface LineaDocumento {
  tipo: TipoItemProforma;
  descripcion: string;
  cantidad: number;
  precioUnitario: string;
  subtotal: string;
  desglose: Array<{ etiqueta: string; cantidad: number }>;
}

/** Contenido del documento que se congela al emitir; el estado y la fecha de emisión se agregan al leerlo. */
export interface ContenidoDocumento {
  numeroCotizacion: string | null;
  codigoPedido: string;
  version: number;
  fecha: string;
  cliente: { nombre: string; documento: string | null };
  servicio: string;
  diseno: { texto: string; canalAprobacion: CanalAprobacion | null };
  lineas: LineaDocumento[];
  totales: { subtotal: string; igv: { incluido: boolean; porcentaje: string }; total: string };
  condiciones: { porcentajeAdelanto: string; porcentajeSaldo: string; montoAdelanto: string; montoSaldo: string };
  metodosPago: Array<{ titular: string; numeroCuenta: string; cci: string }>;
  entrega: { tiempo: string; inicio: string };
  contacto: { telefono: string; instagram: string };
}

export function formatearNumero(numero: number) {
  return String(numero).padStart(2, '0');
}

const TEXTO_DISENO: Record<CanalAprobacion, string> = {
  WHATSAPP: 'Diseño según modelo aprobado por Whatsapp',
};
const TEXTO_DISENO_SIN_CANAL = 'Diseño según modelo aprobado';

export function textoDiseno(canal: CanalAprobacion | null) {
  return canal ? TEXTO_DISENO[canal] : TEXTO_DISENO_SIN_CANAL;
}

/** El canal con el que se aprobaron los diseños del cierre, o null si no hay ninguno o difieren. */
export function canalComun(canales: Array<CanalAprobacion | null | undefined>): CanalAprobacion | null {
  const presentes = canales.filter((canal): canal is CanalAprobacion => Boolean(canal));
  return presentes.length > 0 && presentes.every((canal) => canal === presentes[0]) ? presentes[0] : null;
}

export function fechaLima(fecha: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
}

function desgloseDe(valor: unknown): LineaDocumento['desglose'] {
  if (!Array.isArray(valor)) return [];
  return valor.map((parte: { etiqueta: string; cantidad: number }) => ({ etiqueta: parte.etiqueta, cantidad: parte.cantidad }));
}

/**
 * El IGV no se suma (D-38): el documento menciona su porcentaje y si está incluido, y el total es el subtotal.
 * El saldo es lo que falta después del anticipo.
 */
export function armarDocumento(entrada: EntradaDocumento): ContenidoDocumento {
  const porcentajeAdelanto = Number(entrada.porcentajeAdelanto.toString());
  const montoAdelanto = Number(entrada.montoAdelantoRequerido.toString());
  const subtotal = Number(entrada.subtotal.toString());
  const { empresa } = entrada;
  return {
    numeroCotizacion: entrada.numeroCotizacion === null ? null : formatearNumero(entrada.numeroCotizacion),
    codigoPedido: entrada.codigoPedido,
    version: entrada.version,
    fecha: fechaLima(entrada.fecha),
    cliente: entrada.cliente,
    servicio: empresa.servicioPorDefecto,
    diseno: { texto: entrada.canalAprobacion ? TEXTO_DISENO[entrada.canalAprobacion] : TEXTO_DISENO_SIN_CANAL, canalAprobacion: entrada.canalAprobacion },
    lineas: entrada.items.map((item) => ({
      tipo: item.tipo,
      descripcion: item.descripcionCongelada,
      cantidad: item.cantidad,
      precioUnitario: aDinero(item.precioUnitario),
      subtotal: aDinero(item.subtotal),
      desglose: desgloseDe(item.desglose),
    })),
    totales: {
      subtotal: aDinero(entrada.subtotal),
      igv: { incluido: empresa.igvIncluido, porcentaje: aDinero(empresa.igvPorcentaje) },
      total: aDinero(entrada.subtotal),
    },
    condiciones: {
      porcentajeAdelanto: aDinero(porcentajeAdelanto),
      porcentajeSaldo: aDinero(100 - porcentajeAdelanto),
      montoAdelanto: aDinero(entrada.montoAdelantoRequerido),
      montoSaldo: aDinero((subtotal - montoAdelanto).toFixed(2)),
    },
    metodosPago: [{ titular: empresa.razonSocial, numeroCuenta: empresa.numeroCuenta, cci: empresa.cci }],
    entrega: { tiempo: empresa.tiempoEntrega, inicio: empresa.inicioProyecto },
    contacto: { telefono: empresa.telefono, instagram: empresa.instagram },
  };
}
