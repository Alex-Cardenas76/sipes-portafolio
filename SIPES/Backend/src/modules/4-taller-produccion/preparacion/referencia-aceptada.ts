import { corteEfectivo, CorteBase } from '../../../core/utils/corte-efectivo';

/**
 * La tabla de referencia de Preparación se arma con las versiones cerradas de Lista y Diseño sobre las que se aceptó la
 * confirmación, no con las prendas y los diseños vivos: así no cambia mientras no haya una reapertura y una nueva aceptación.
 */
export interface TelaReferencia {
  id: string;
  codigo: string;
  etiqueta: string;
}

interface ValorCerrado {
  atributoCodigo: string;
  valorId?: string;
  valorCodigo: string;
  valorEtiqueta: string;
}

interface TallaCerrada {
  codigo: string;
  etiqueta: string;
}

interface PrendaCerrada {
  producto?: { codigo: string; nombre?: string };
  diseno: { id: string; nombre: string } | null;
  excepciones: ValorCerrado[];
  corte?: CorteBase | null;
  corteEsExcepcion?: boolean;
  nombreEnPrenda?: string | null;
  numero?: string | null;
  genero?: string | null;
  tipoPrenda?: string | null;
  esArquero?: boolean;
  observaciones?: string | null;
  talla?: TallaCerrada | null;
  tallaShort?: TallaCerrada | null;
}

interface GrupoCerrado {
  nombre?: string;
  producto: { codigo: string; nombre?: string };
  corte?: CorteBase | null;
  participantes: Array<{ nombrePersona?: string | null; prendas: PrendaCerrada[] }>;
}

export interface ListaCerrada {
  datos?: { grupos?: GrupoCerrado[]; telaPedido?: { codigo: string; etiqueta: string } | null };
}

export interface DisenoCerrado {
  datos?: { disenos?: Array<{ id: string; configuracion: ValorCerrado[] }> };
}

export interface CorteUsado {
  codigo: string;
  etiqueta: string;
  prendas: number;
  /** Cuántas de esas prendas tienen un corte distinto del de su grupo. */
  excepciones: number;
}

const ATRIBUTO_TELA = 'TELA';
const ATRIBUTO_TELA_SHORT = 'TELA_SHORT';

function prendasDe(lista: ListaCerrada) {
  return (lista.datos?.grupos ?? []).flatMap((grupo) => grupo.participantes.flatMap((participante) => participante.prendas.map((prenda) => ({ grupo, prenda }))));
}

export function telaEfectiva(prenda: PrendaCerrada, configuracion: ValorCerrado[] | undefined, atributo: 'TELA' | 'TELA_SHORT', telaPedido: NonNullable<ListaCerrada['datos']>['telaPedido']) {
  if (!prenda.diseno) return null;
  const coincide = (valor: ValorCerrado) => valor.atributoCodigo.toUpperCase() === atributo;
  const excepcion = prenda.excepciones.find(coincide);
  const valor = excepcion ?? configuracion?.find(coincide);
  if (valor) return { id: valor.valorId, codigo: valor.valorCodigo, etiqueta: valor.valorEtiqueta, esExcepcion: Boolean(excepcion) };
  return atributo === ATRIBUTO_TELA && telaPedido ? { ...telaPedido, id: undefined, esExcepcion: false } : null;
}

/** Telas de las prendas con diseño: la excepción de la prenda, la configuración del diseño o, para la tela principal, la del pedido. */
export function telasDeLaVersion(lista: ListaCerrada, diseno: DisenoCerrado, productosConShort: Set<string>, catalogo: TelaReferencia[]): TelaReferencia[] {
  const canonicas = new Map(catalogo.map((tela) => [tela.codigo.toUpperCase(), tela]));
  const configuraciones = new Map((diseno.datos?.disenos ?? []).map((item) => [item.id, item.configuracion]));
  const telas = new Map<string, TelaReferencia>();

  for (const { grupo, prenda } of prendasDe(lista)) {
    if (!prenda.diseno) continue;
    const atributos = productosConShort.has((prenda.producto ?? grupo.producto).codigo) ? [ATRIBUTO_TELA, ATRIBUTO_TELA_SHORT] as const : [ATRIBUTO_TELA] as const;
    for (const atributo of atributos) {
      const valor = telaEfectiva(prenda, configuraciones.get(prenda.diseno.id), atributo, lista.datos?.telaPedido);
      if (!valor) continue;
      const tela = canonicas.get(valor.codigo.toUpperCase()) ?? (valor.id ? { id: valor.id, codigo: valor.codigo, etiqueta: valor.etiqueta } : undefined);
      if (tela) telas.set(tela.id, { id: tela.id, codigo: tela.codigo, etiqueta: tela.etiqueta });
    }
  }
  return [...telas.values()].sort((a, b) => a.etiqueta.localeCompare(b.etiqueta));
}

/** Diseños que usan las prendas de la versión cerrada de la Lista. */
export function disenosUsados(lista: ListaCerrada): Array<{ id: string; nombre: string }> {
  const disenos = new Map<string, { id: string; nombre: string }>();
  for (const { prenda } of prendasDe(lista)) {
    if (prenda.diseno) disenos.set(prenda.diseno.id, { id: prenda.diseno.id, nombre: prenda.diseno.nombre });
  }
  return [...disenos.values()];
}

/** Cortes con los que se fabrican las prendas: el congelado en el cierre o, en cierres anteriores, el derivado del grupo y las excepciones. */
export function cortesUsados(lista: ListaCerrada): CorteUsado[] {
  const cortes = new Map<string, CorteUsado>();
  for (const { grupo, prenda } of prendasDe(lista)) {
    const corte = prenda.corte !== undefined ? prenda.corte : corteEfectivo(prenda.excepciones, grupo.corte);
    if (!corte) continue;
    const esExcepcion = prenda.corte !== undefined ? Boolean(prenda.corteEsExcepcion) : (corteEfectivo(prenda.excepciones, grupo.corte)?.esExcepcion ?? false);
    const actual = cortes.get(corte.codigo) ?? { codigo: corte.codigo, etiqueta: corte.etiqueta, prendas: 0, excepciones: 0 };
    actual.prendas += 1;
    if (esExcepcion) actual.excepciones += 1;
    cortes.set(corte.codigo, actual);
  }
  return [...cortes.values()].sort((a, b) => a.etiqueta.localeCompare(b.etiqueta));
}
