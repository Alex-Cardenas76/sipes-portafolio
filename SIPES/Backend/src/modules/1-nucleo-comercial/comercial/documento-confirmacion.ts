import { CanalAprobacion, Prisma, TipoItemProforma, TipoRegalo } from '@prisma/client';
import { aDinero } from '../../../core/dto/respuestas-comunes';
import { corteEfectivo } from '../../../core/utils/corte-efectivo';
import { cantidadesDePedido, CantidadesPedido } from '../../2-operacion-prendas/prendas/cantidades-prendas';
import { NOMBRE_DE_REGALO } from '../regalos/reglas-regalo';
import { posicionDePago } from './adelanto-saldo';
import { compararCodigosTalla } from './calculo-proforma';
import { fechaLima, textoDiseno } from './documento-proforma';

type Monetario = { toString(): string } | number | string;

export const ATRIBUTO_TELA_DOCUMENTO = 'TELA';
export const ATRIBUTO_CUELLO_DOCUMENTO = 'CUELLO';
export const ATRIBUTO_MANGA_DOCUMENTO = 'MANGA';
export const VALOR_MANGA_CORTA_DOCUMENTO = 'CORTA';

export interface ValorConfiguracion {
  atributoCodigo: string;
  valorCodigo: string;
  valorEtiqueta: string;
}

export interface PrendaDeLista {
  producto?: { codigo: string; nombre: string };
  tipoPrenda: string;
  esArquero: boolean;
  nombreEnPrenda: string | null;
  numero: string | null;
  genero: string;
  observaciones: string | null;
  talla: { codigo: string; etiqueta: string } | null;
  diseno: { id: string; nombre: string } | null;
  excepciones: Array<ValorConfiguracion & { atributoNombre?: string }>;
  tallaShort?: PrendaDeLista['talla'];
  personalizaciones?: Array<{ ubicacionNombre: string; contenido: string }>;
  /** Corte efectivo congelado al cerrar la Lista; ausente en los cierres anteriores, que lo derivan de las excepciones y del grupo. */
  corte?: { codigo: string; etiqueta: string } | null;
  corteEsExcepcion?: boolean;
}

export interface GrupoDeLista {
  variosProductos?: boolean;
  id?: string;
  nombre?: string;
  /** Productos de venta acordados del grupo; ausente en los cierres anteriores a que el documento los distinguiera. */
  cantidadContratada?: number;
  producto: { codigo: string; nombre: string };
  /** Corte del grupo; ausente en los cierres anteriores a que el snapshot lo trajera. */
  corte?: { codigo: string; etiqueta: string } | null;
  cortePorPrenda?: boolean;
  participantes: Array<{ prendas: PrendaDeLista[] }>;
}

export interface DisenoDeCierre {
  id: string;
  configuracion: ValorConfiguracion[];
  nombre?: string;
  versionAprobada?: { id?: string; numero?: number; canalAprobacion?: CanalAprobacion | null } | null;
}

export interface EntregaDeDocumento {
  modalidad: string | null;
  persona: string | null;
  telefono: string | null;
  lugar: string | null;
  provincia: string | null;
  distrito: string | null;
  departamento?: string;
  agenciaDestino?: string;
  referencia?: string;
}

export interface EntradaConfirmacion {
  version: number;
  fecha: Date;
  codigoPedido: string;
  nombreProyecto: string | null;
  fechaEntrega: Date | null;
  indicacionesCliente: string | null;
  observaciones: string | null;
  telaPedido: string | null;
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
  /** Total pagado en el pedido hasta ahora, contando los pagos de confirmaciones anteriores. */
  pagado: Monetario;
  /** Regalos acordados al cerrar la Lista. */
  regalos: Array<{ tipo: string; cantidad: number }>;
  grupos: GrupoDeLista[];
  disenos: Array<{ id: string; nombre: string }>;
  configuraciones: DisenoDeCierre[];
  entrega: EntregaDeDocumento;
}

export interface LineaConfirmacion {
  tipo: TipoItemProforma;
  descripcion: string;
  cantidad: number;
  precioUnitario: string;
  subtotal: string;
  desglose: Array<{ etiqueta: string; cantidad: number }>;
}

export interface FilaNominal {
  disenoId?: string | null;
  tallaShort?: string;
  detalles?: string[];
  talla: string;
  nombre: string;
  numero: string;
  prenda: string;
  genero: 'DAMA' | 'CABALLERO' | null;
  /** Corte con el que se fabrica esta prenda: el de su grupo o su excepción. */
  corte: string | null;
  /** Verdadero cuando la prenda tiene un corte distinto del de su grupo. */
  corteEsExcepcion: boolean;
}

export interface BloqueNominal {
  disenoId: string | null;
  disenoNombre: string;
  filas: FilaNominal[];
}

export interface DisenoConfirmacion {
  disenoId: string;
  nombre: string;
  /** Versión aprobada del diseño: con su id el frontend pide el enlace temporal de la imagen (`GET /api/disenos/versiones/:id/imagen`). */
  versionId: string | null;
  versionNumero: number | null;
  configuracion?: Array<{ etiqueta: string; valor: string }>;
}

export interface GrupoConfirmacion {
  grupoId: string | null;
  nombre: string;
  producto: { codigo: string; nombre: string };
  /** `null` cuando el cierre de la Lista no registró el corte del grupo. */
  corte: { codigo: string; etiqueta: string } | null;
  cortePorPrenda?: boolean;
  disenos: DisenoConfirmacion[];
  filas: FilaNominal[];
}

export interface ContenidoConfirmacion {
  titulo: string;
  codigoPedido: string;
  nombreProyecto: string | null;
  version: number;
  fecha: string;
  fechaEntrega: string | null;
  cliente: { nombre: string; documento: string | null };
  cantidad: { texto: string; detalle: Array<{ descripcion: string; cantidad: number }>; totales?: CantidadesPedido };
  precios: {
    lineas: LineaConfirmacion[];
    total: string;
    porcentajeAdelanto: string;
    inicial: string;
    saldo: string;
    /** Pagos recibidos hasta que se emitió el documento; los de confirmaciones anteriores cuentan. Ausente en documentos anteriores al 2026-11-11. */
    pagado?: string;
    adelantoPendiente?: string;
    saldoPorPagar?: string;
    excedente?: string;
  };
  detalles: { tela: string | null; cuello: string | null; corte: string | null; diseno: string };
  entrega: EntregaDeDocumento;
  indicacionesCliente: string | null;
  observaciones: string | null;
  /** Regalos acordados, por tipo y cantidad. Los documentos congelados antes de existir no lo traen. */
  regalos?: Array<{ tipo: TipoRegalo; nombre: string; cantidad: number }>;
  listaNominal: BloqueNominal[];
  /** Un bloque por grupo, con su corte, su diseño y su lista nominal. Los documentos congelados antes de existir no lo traen. */
  grupos: GrupoConfirmacion[];
}

const GENERO_DAMA = ['MUJER', 'NINA'];
const GENERO_CABALLERO = ['HOMBRE', 'NINO'];
const SIN_DISENO = 'Sin diseño';

function desgloseDe(valor: unknown): LineaConfirmacion['desglose'] {
  if (!Array.isArray(valor)) return [];
  return valor.map((parte: { etiqueta: string; cantidad: number }) => ({ etiqueta: parte.etiqueta, cantidad: parte.cantidad }));
}

function generoDe(genero: string): FilaNominal['genero'] {
  if (GENERO_DAMA.includes(genero)) return 'DAMA';
  if (GENERO_CABALLERO.includes(genero)) return 'CABALLERO';
  return null;
}

function mangaCorta(prenda: PrendaDeLista, configuraciones: DisenoDeCierre[]) {
  const excepcion = prenda.excepciones.find((valor) => valor.atributoCodigo === ATRIBUTO_MANGA_DOCUMENTO);
  const configurada = configuraciones
    .find((diseno) => diseno.id === prenda.diseno?.id)
    ?.configuracion.find((valor) => valor.atributoCodigo === ATRIBUTO_MANGA_DOCUMENTO);
  return (excepcion ?? configurada)?.valorCodigo === VALOR_MANGA_CORTA_DOCUMENTO;
}

function etiquetaDePrenda(producto: string, prenda: PrendaDeLista, corta: boolean) {
  const base = prenda.esArquero ? `${producto} de arquero` : producto;
  return corta && prenda.esArquero ? `${base} manga corta` : base;
}

function nombrePrendaNominal(producto: string, prenda: PrendaDeLista, corta: boolean) {
  const principal = prenda.esArquero ? `${producto} arquero` : producto;
  const partes = [principal.toUpperCase()];
  if (prenda.esArquero && corta) partes.push('(Manga corta)');
  if (prenda.observaciones?.trim()) partes.push(`(${prenda.observaciones.trim()})`);
  return partes.join(' ');
}

function etiquetaDeTalla(talla: PrendaDeLista['talla']) {
  return talla?.etiqueta || talla?.codigo || '-';
}

function unicos(valores: Array<string | undefined>) {
  return [...new Set(valores.filter((valor): valor is string => Boolean(valor)))];
}

function textoOpcional(valores: string[]) {
  return valores.length ? valores.join('/') : null;
}

function resumirCantidad(grupos: GrupoDeLista[], configuraciones: DisenoDeCierre[]) {
  const conteo = new Map<string, number>();
  for (const grupo of grupos) {
    for (const participante of grupo.participantes) {
      for (const prenda of participante.prendas) {
        const producto = (prenda.producto ?? grupo.producto).nombre;
        const base = etiquetaDePrenda(producto, prenda, mangaCorta(prenda, configuraciones));
        const descripcion = prenda.tipoPrenda === 'OBSEQUIO' ? `${producto} de regalo` : prenda.tipoPrenda === 'MUESTRA' ? `${producto} de muestra` : base;
        conteo.set(descripcion, (conteo.get(descripcion) ?? 0) + 1);
      }
    }
  }
  const detalle = [...conteo.entries()].map(([descripcion, cantidad]) => ({ descripcion, cantidad }));
  const todosTienenContratada = grupos.every((grupo) => grupo.cantidadContratada !== undefined);
  const prendas = grupos.flatMap((grupo) => grupo.participantes.flatMap((participante) => participante.prendas));
  return {
    texto: detalle.map(({ cantidad, descripcion }) => `${cantidad} x ${descripcion}`).join(' + '),
    detalle,
    ...(todosTienenContratada ? { totales: cantidadesDePedido(grupos.map((grupo) => grupo.cantidadContratada ?? 0), prendas) } : {}),
  };
}

interface FilaConOrden {
  fila: FilaNominal;
  codigoTalla: string;
}

/** El corte congelado en el cierre; si el cierre es anterior, se deriva de las excepciones de la prenda y del corte de su grupo. */
function corteDeFila(grupo: GrupoDeLista, prenda: PrendaDeLista): { etiqueta: string | null; esExcepcion: boolean } {
  if (prenda.corte !== undefined) return { etiqueta: prenda.corte?.etiqueta ?? null, esExcepcion: Boolean(prenda.corteEsExcepcion) };
  const derivado = corteEfectivo(prenda.excepciones, grupo.corte);
  return { etiqueta: derivado?.etiqueta ?? null, esExcepcion: derivado?.esExcepcion ?? false };
}

function filaNominal(grupo: GrupoDeLista, prenda: PrendaDeLista, configuraciones: DisenoDeCierre[]): FilaConOrden {
  const corte = corteDeFila(grupo, prenda);
  const detalles = [
    ...(prenda.tipoPrenda === 'OBSEQUIO' ? ['Regalo'] : prenda.tipoPrenda === 'MUESTRA' ? ['Muestra'] : []),
    ...prenda.excepciones.filter((valor) => valor.atributoCodigo !== 'CORTE' && valor.atributoNombre)
      .map((valor) => valor.atributoNombre + ': ' + valor.valorEtiqueta),
    ...(prenda.personalizaciones ?? []).map((valor) => valor.ubicacionNombre + ': ' + valor.contenido),
  ];
  return {
    codigoTalla: prenda.talla?.codigo ?? '',
    fila: {
      talla: etiquetaDeTalla(prenda.talla),
      ...(prenda.tallaShort ? { tallaShort: etiquetaDeTalla(prenda.tallaShort) } : {}),
      ...(detalles.length ? { detalles } : {}),
      nombre: prenda.nombreEnPrenda?.trim() || '-',
      numero: prenda.numero?.trim() || '-',
      prenda: nombrePrendaNominal((prenda.producto ?? grupo.producto).nombre, prenda, mangaCorta(prenda, configuraciones)),
      genero: generoDe(prenda.genero),
      corte: corte.etiqueta,
      corteEsExcepcion: corte.esExcepcion,
    },
  };
}

function ordenarFilas(filas: FilaConOrden[]) {
  return [...filas].sort((a, b) => compararCodigosTalla(a.codigoTalla, b.codigoTalla) || a.fila.nombre.localeCompare(b.fila.nombre)).map(({ fila }) => fila);
}

function armarGrupos(grupos: GrupoDeLista[], disenos: EntradaConfirmacion['disenos'], configuraciones: DisenoDeCierre[], telaPedido: string | null): GrupoConfirmacion[] {
  return grupos.map((grupo, indice) => {
    const filas: FilaConOrden[] = [];
    const usados = new Map<string, DisenoConfirmacion>();
    for (const participante of grupo.participantes) {
      for (const prenda of participante.prendas) {
        const disenoId = prenda.diseno?.id ?? null;
        const { fila, codigoTalla } = filaNominal(grupo, prenda, configuraciones);
        filas.push({ codigoTalla, fila: { ...fila, disenoId } });
        if (!disenoId || usados.has(disenoId)) continue;
        const diseno = configuraciones.find((item) => item.id === disenoId);
        const aprobada = diseno?.versionAprobada;
        const etiquetas: Record<string, string> = {
          TELA: 'Tela', TELA_SHORT: 'Tela del short', CUELLO: 'Cuello', MANGA: 'Manga',
          ACABADO: 'Acabado', RIB_CUELLO: 'Rib en cuello', RIB_MANGAS: 'Rib en mangas',
        };
        const configuracion = (diseno?.configuracion ?? [])
          .filter((valor) => etiquetas[valor.atributoCodigo] && valor.valorCodigo !== 'NO' && valor.valorCodigo !== 'NINGUNO')
          .map((valor) => ({ etiqueta: etiquetas[valor.atributoCodigo], valor: valor.valorEtiqueta }));
        if (telaPedido && !configuracion.some((valor) => valor.etiqueta === 'Tela')) {
          configuracion.unshift({ etiqueta: 'Tela', valor: telaPedido });
        }
        usados.set(disenoId, {
          disenoId,
          nombre: prenda.diseno?.nombre ?? disenos.find((diseno) => diseno.id === disenoId)?.nombre ?? SIN_DISENO,
          versionId: aprobada?.id ?? null,
          versionNumero: aprobada?.numero ?? null,
          ...(configuracion.length ? { configuracion } : {}),
        });
      }
    }
    return {
      grupoId: grupo.id ?? null,
      nombre: grupo.nombre ?? `${grupo.producto.nombre} ${indice + 1}`,
      producto: grupo.variosProductos
        ? { codigo: 'VARIOS_PRODUCTOS', nombre: 'Varios productos' }
        : { codigo: grupo.producto.codigo, nombre: grupo.producto.nombre },
      corte: grupo.corte ? { codigo: grupo.corte.codigo, etiqueta: grupo.corte.etiqueta } : null,
      cortePorPrenda: grupo.cortePorPrenda,
      disenos: [...usados.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)),
      filas: ordenarFilas(filas),
    };
  });
}

function armarListaNominal(grupos: GrupoDeLista[], disenos: EntradaConfirmacion['disenos'], configuraciones: DisenoDeCierre[]): BloqueNominal[] {
  const bloques = new Map<string, { disenoId: string | null; disenoNombre: string; filas: FilaConOrden[] }>();
  for (const grupo of grupos) {
    for (const participante of grupo.participantes) {
      for (const prenda of participante.prendas) {
        const disenoId = prenda.diseno?.id ?? null;
        const nombre = prenda.diseno?.nombre ?? disenos.find((diseno) => diseno.id === disenoId)?.nombre ?? SIN_DISENO;
        const bloque = bloques.get(disenoId ?? SIN_DISENO) ?? { disenoId, disenoNombre: nombre, filas: [] };
        bloque.filas.push(filaNominal(grupo, prenda, configuraciones));
        bloques.set(disenoId ?? SIN_DISENO, bloque);
      }
    }
  }
  return [...bloques.values()]
    .sort((a, b) => a.disenoNombre.localeCompare(b.disenoNombre))
    .map(({ disenoId, disenoNombre, filas }) => ({
      disenoId,
      disenoNombre,
      filas: ordenarFilas(filas),
    }));
}

const TIPOS_DE_REGALO = Object.values(TipoRegalo) as string[];

function regalosDelDocumento(regalos: EntradaConfirmacion['regalos']): NonNullable<ContenidoConfirmacion['regalos']> {
  return regalos
    .filter((regalo) => TIPOS_DE_REGALO.includes(regalo.tipo) && regalo.cantidad > 0)
    .map((regalo) => ({ tipo: regalo.tipo as TipoRegalo, nombre: NOMBRE_DE_REGALO[regalo.tipo as TipoRegalo], cantidad: regalo.cantidad }));
}

export function armarConfirmacion(entrada: EntradaConfirmacion): ContenidoConfirmacion {
  const subtotal = Number(entrada.subtotal.toString());
  const inicial = Number(entrada.montoAdelantoRequerido.toString());
  const posicion = posicionDePago(new Prisma.Decimal(entrada.subtotal.toString()), new Prisma.Decimal(entrada.montoAdelantoRequerido.toString()), new Prisma.Decimal(entrada.pagado.toString()));
  const valoresDe = (atributo: string) =>
    entrada.configuraciones.flatMap((diseno) => diseno.configuracion.filter((valor) => valor.atributoCodigo === atributo).map((valor) => valor.valorEtiqueta));
  const canales = unicos(entrada.configuraciones.map((diseno) => diseno.versionAprobada?.canalAprobacion ?? undefined)) as CanalAprobacion[];
  const canal = canales.length === 1 ? canales[0] : null;
  const titulo = `CONFIRMACIÓN PEDIDO - ${entrada.nombreProyecto?.trim() || entrada.codigoPedido}`;
  return {
    titulo,
    codigoPedido: entrada.codigoPedido,
    nombreProyecto: entrada.nombreProyecto,
    version: entrada.version,
    fecha: fechaLima(entrada.fecha),
    fechaEntrega: entrada.fechaEntrega ? fechaLima(entrada.fechaEntrega) : null,
    cliente: entrada.cliente,
    cantidad: resumirCantidad(entrada.grupos, entrada.configuraciones),
    precios: {
      lineas: entrada.items.map((item) => ({
        tipo: item.tipo,
        descripcion: item.descripcionCongelada,
        cantidad: item.cantidad,
        precioUnitario: aDinero(item.precioUnitario),
        subtotal: aDinero(item.subtotal),
        desglose: desgloseDe(item.desglose),
      })),
      total: aDinero(entrada.subtotal),
      porcentajeAdelanto: aDinero(entrada.porcentajeAdelanto),
      inicial: aDinero(entrada.montoAdelantoRequerido),
      saldo: aDinero((subtotal - inicial).toFixed(2)),
      pagado: aDinero(posicion.pagado),
      adelantoPendiente: aDinero(posicion.adelantoPendiente),
      saldoPorPagar: aDinero(posicion.saldo),
      excedente: aDinero(posicion.excedente),
    },
    detalles: {
      tela: textoOpcional(unicos([entrada.telaPedido ?? undefined, ...valoresDe(ATRIBUTO_TELA_DOCUMENTO)])),
      cuello: textoOpcional(unicos(valoresDe(ATRIBUTO_CUELLO_DOCUMENTO))),
      corte: textoOpcional(unicos(entrada.grupos.flatMap((grupo) => grupo.participantes.flatMap((participante) => participante.prendas.map((prenda) => corteDeFila(grupo, prenda).etiqueta ?? undefined))))),
      diseno: textoDiseno(canal),
    },
    entrega: entrada.entrega,
    indicacionesCliente: entrada.indicacionesCliente?.trim() || null,
    observaciones: entrada.observaciones?.trim() || null,
    regalos: regalosDelDocumento(entrada.regalos),
    listaNominal: armarListaNominal(entrada.grupos, entrada.disenos, entrada.configuraciones),
    grupos: armarGrupos(entrada.grupos, entrada.disenos, entrada.configuraciones, entrada.telaPedido),
  };
}
