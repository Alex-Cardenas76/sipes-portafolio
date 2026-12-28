import {
  MINIMO_COMPLEMENTO_OTRA_TELA,
  MINIMO_FALDAS,
  MINIMO_PARES_MANGAS,
  MINIMO_PARES_MEDIAS,
  MINIMO_SHORTS,
} from '../../../core/utils/reglas-comerciales';

export type ClaseProducto = 'MANGAS' | 'CAMISETA_SUELTA' | 'CONJUNTO' | 'SHORTS' | 'FALDAS' | 'MEDIAS';

export interface Tela {
  codigo: string;
  etiqueta: string;
}

export interface PrendaParaMinimos {
  clase: ClaseProducto;
  esObsequio: boolean;
  esVenta: boolean;
  tela: Tela | null;
}

export interface ResultadoMinimos {
  incumplimientos: string[];
}

export interface ComposicionProducto {
  codigo: string;
  cantidadCamisetas: number;
  cantidadShorts: number;
  cantidadParesMedias: number;
  cantidadFaldas: number;
}

type Conteo = Map<string, { etiqueta: string; cantidad: number }>;

const CLASES_BASE_POR_TELA: ClaseProducto[] = ['CAMISETA_SUELTA', 'CONJUNTO'];
const CLASES_COMPLEMENTARIAS_POR_TELA: ClaseProducto[] = ['SHORTS', 'FALDAS'];
const CLASES_SIN_TELA: ClaseProducto[] = ['SHORTS', 'FALDAS', 'MEDIAS'];

const PRODUCTOS_SIN_TELA: Array<{ clase: ClaseProducto; minimo: number; singular: string; plural: string }> = [
  { clase: 'SHORTS', minimo: MINIMO_SHORTS, singular: 'short', plural: 'shorts' },
  { clase: 'FALDAS', minimo: MINIMO_FALDAS, singular: 'falda', plural: 'faldas' },
  { clase: 'MEDIAS', minimo: MINIMO_PARES_MEDIAS, singular: 'par de medias', plural: 'pares de medias' },
];

export function clasificarProducto(producto: ComposicionProducto, codigoMangas: string): ClaseProducto {
  if (producto.codigo === codigoMangas) return 'MANGAS';
  if (producto.cantidadCamisetas === 0) {
    if (producto.cantidadShorts > 0) return 'SHORTS';
    if (producto.cantidadFaldas > 0) return 'FALDAS';
    return 'MEDIAS';
  }
  const piezasAdicionales = producto.cantidadShorts + producto.cantidadParesMedias + producto.cantidadFaldas;
  return piezasAdicionales === 0 ? 'CAMISETA_SUELTA' : 'CONJUNTO';
}

function contarPorTela(prendas: PrendaParaMinimos[], clases: ClaseProducto[]): Conteo {
  const conteo: Conteo = new Map();
  for (const prenda of prendas) {
    if (!prenda.tela || !clases.includes(prenda.clase)) continue;
    const actual = conteo.get(prenda.tela.codigo);
    if (actual) actual.cantidad += 1;
    else conteo.set(prenda.tela.codigo, { etiqueta: prenda.tela.etiqueta, cantidad: 1 });
  }
  return conteo;
}

function llegaAlMinimo(conteo: Conteo, minimo: number) {
  return [...conteo.values()].some((tela) => tela.cantidad >= minimo);
}

function textoCantidad(cantidad: number, singular: string, plural: string) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

interface ProductoEvaluado {
  conteo: Conteo;
  minimo: number;
  esPrincipal: boolean;
  singular: string;
  plural: string;
}

function evaluarProducto(producto: ProductoEvaluado, telasSoporte: Set<string>, incumplimientos: string[]) {
  for (const [codigoTela, tela] of producto.conteo) {
    if (tela.cantidad >= producto.minimo || telasSoporte.has(codigoTela)) continue;
    const cantidad = textoCantidad(tela.cantidad, producto.singular, producto.plural);
    if (producto.esPrincipal) {
      incumplimientos.push(`La tela ${tela.etiqueta} tiene solo ${cantidad}; una segunda tela necesita al menos ${producto.minimo}.`);
    } else if (tela.cantidad < MINIMO_COMPLEMENTO_OTRA_TELA) {
      incumplimientos.push(
        `La tela ${tela.etiqueta} tiene solo ${cantidad}; un complemento en otra tela necesita al menos ${MINIMO_COMPLEMENTO_OTRA_TELA}.`,
      );
    }
  }
}

function evaluarSinTela(ventas: PrendaParaMinimos[], contadosPorTela: ClaseProducto[], incumplimientos: string[]) {
  for (const producto of PRODUCTOS_SIN_TELA) {
    if (contadosPorTela.includes(producto.clase)) continue;
    const cantidad = ventas.filter((prenda) => prenda.clase === producto.clase).length;
    if (cantidad === 0 || cantidad >= producto.minimo || cantidad >= MINIMO_COMPLEMENTO_OTRA_TELA) continue;
    incumplimientos.push(
      `Hay solo ${textoCantidad(cantidad, producto.singular, producto.plural)}; un complemento necesita al menos ${MINIMO_COMPLEMENTO_OTRA_TELA}.`,
    );
  }
}

export function evaluarMinimos(prendas: PrendaParaMinimos[]): ResultadoMinimos {
  const incumplimientos: string[] = [];
  const ventas = prendas.filter((prenda) => prenda.esVenta);

  const hayCamisetas = ventas.some((prenda) => CLASES_BASE_POR_TELA.includes(prenda.clase));
  const clasesPorTela = hayCamisetas ? [...CLASES_BASE_POR_TELA, ...CLASES_COMPLEMENTARIAS_POR_TELA] : CLASES_BASE_POR_TELA;
  const clasesExentasDeTela = CLASES_SIN_TELA.filter((clase) => !clasesPorTela.includes(clase));

  const sinTela = ventas.filter((prenda) => !prenda.tela && !clasesExentasDeTela.includes(prenda.clase)).length;
  if (sinTela > 0) {
    incumplimientos.push(
      `Hay ${textoCantidad(sinTela, 'prenda sin tela definida', 'prendas sin tela definida')}; elija la tela del pedido o la del diseño.`,
    );
  }

  const unidades = contarPorTela(ventas, clasesPorTela);
  const pares = contarPorTela(ventas, ['MANGAS']);
  // Las camisetas y los conjuntos no tienen mínimo: un pedido pequeño es válido y su precio lo revisa Recepción.
  const unidadesPrincipal = unidades.size > 0;
  const mangasPrincipal = llegaAlMinimo(pares, MINIMO_PARES_MANGAS);

  const sinTelaPrincipal = PRODUCTOS_SIN_TELA.some(
    (producto) => ventas.filter((prenda) => prenda.clase === producto.clase).length >= producto.minimo,
  );

  if (!unidadesPrincipal && !mangasPrincipal && !sinTelaPrincipal) {
    incumplimientos.push(
      `El pedido no alcanza el mínimo: al menos una camiseta o un conjunto, ${MINIMO_PARES_MANGAS} pares de mangas, ${MINIMO_SHORTS} shorts, ${MINIMO_FALDAS} faldas o ${MINIMO_PARES_MEDIAS} pares de medias.`,
    );
  } else {
    const telasSoporte = new Set<string>();
    for (const codigo of unidades.keys()) telasSoporte.add(codigo);
    for (const [codigo, tela] of pares) if (tela.cantidad >= MINIMO_PARES_MANGAS) telasSoporte.add(codigo);
    evaluarProducto(
      { conteo: pares, minimo: MINIMO_PARES_MANGAS, esPrincipal: mangasPrincipal, singular: 'par de mangas', plural: 'pares de mangas' },
      telasSoporte,
      incumplimientos,
    );
    evaluarSinTela(ventas, clasesPorTela, incumplimientos);
  }

  return { incumplimientos };
}
