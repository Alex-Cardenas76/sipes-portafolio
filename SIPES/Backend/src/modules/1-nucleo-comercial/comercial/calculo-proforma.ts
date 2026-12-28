import { BadRequestException } from '@nestjs/common';
import { BaseTarifa, Prisma, TipoItemProforma, TipoTarifa } from '@prisma/client';
import { CODIGO_PRODUCTO_MANGAS } from '../../../core/utils/reglas-comerciales';
import { acuerdosDeRegalo, itemsDeRegalo } from './regalo-proforma';

export interface ValorSnapshot {
  atributoCodigo: string;
  valorCodigo: string;
  valorEtiqueta: string;
}

export interface PrendaSnapshot {
  producto?: GrupoSnapshot['producto'];
  tipoPrenda: string;
  esArquero: boolean;
  talla: { codigo: string; etiqueta: string };
  diseno: { id: string };
  excepciones: ValorSnapshot[];
}

export interface GrupoSnapshot {
  producto: { codigo: string; nombre: string };
  participantes: Array<{ prendas: PrendaSnapshot[] }>;
}

export interface ListaSnapshot {
  grupos: GrupoSnapshot[];
  telaPedido?: { codigo: string; etiqueta: string } | null;
  /** Regalos acordados al cerrar la Lista; los cierres anteriores a los regalos individuales no traen este campo. */
  regalos?: Array<{ tipo: string; cantidad: number }>;
}

export interface DisenoSnapshot {
  disenos: Array<{ id: string; configuracion: ValorSnapshot[] }>;
}

export interface TarifaVigente {
  id: string;
  tipo: TipoTarifa;
  concepto: string;
  valor: Prisma.Decimal;
  base: BaseTarifa;
}

export interface DesgloseItem {
  etiqueta: string;
  cantidad: number;
}

export interface ItemAutomatico {
  tipo: TipoItemProforma;
  descripcion: string;
  cantidad: number;
  tarifaId?: string;
  precioUnitario?: number;
  desglose?: DesgloseItem[];
}

export interface ResultadoCalculo {
  items: ItemAutomatico[];
  advertencias: string[];
}

interface Parte {
  clave: string;
  etiqueta: string;
  cantidad: number;
}

interface Acumulado {
  tarifa: TarifaVigente;
  etiqueta: string;
  cantidad: number;
  partes: Map<string, Parte>;
}

const TALLAS_LETRA = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

// Las tallas numéricas (infantiles) van primero y de menor a mayor; después S, M, L...; lo desconocido al final.
export function compararCodigosTalla(a: string, b: string) {
  const rango = (codigo: string) => {
    if (/^\d+$/.test(codigo)) return [0, Number(codigo)];
    const posicion = TALLAS_LETRA.indexOf(codigo);
    return posicion >= 0 ? [1, posicion] : [2, 0];
  };
  const [grupoA, ordenA] = rango(a);
  const [grupoB, ordenB] = rango(b);
  return grupoA - grupoB || ordenA - ordenB || a.localeCompare(b);
}

function compararTallas(a: Parte, b: Parte) {
  return compararCodigosTalla(a.clave, b.clave);
}

const ATRIBUTO_TELA = 'TELA';
const ATRIBUTO_CUELLO = 'CUELLO';
const ATRIBUTO_ACABADO = 'ACABADO';
const ATRIBUTO_MANGA = 'MANGA';
const VALOR_MANGA_CORTA = 'CORTA';

// Convenciones de las tarifas `ADICIONAL` que usa el cálculo (D-33):
// - `ARQUERO_<código del producto>`: recargo de una prenda de arquero de ese producto (una vez por prenda).
// - `OBSEQUIO` y `MUESTRA`: precio de una prenda de ese tipo; el valor habitual es 0.
const PREFIJO_TARIFA_ARQUERO = 'ARQUERO_';
const ETIQUETA_SIN_COBRO: Record<string, string> = { OBSEQUIO: 'Obsequio', MUESTRA: 'Muestra' };

function valorEfectivo(prenda: PrendaSnapshot, diseno: DisenoSnapshot, atributoCodigo: string, porDefecto: ValorSnapshot | null = null): ValorSnapshot | null {
  const excepcion = prenda.excepciones.find((valor) => valor.atributoCodigo === atributoCodigo);
  if (excepcion) return excepcion;
  const configuracion = diseno.disenos.find((candidato) => candidato.id === prenda.diseno.id)?.configuracion ?? [];
  return configuracion.find((valor) => valor.atributoCodigo === atributoCodigo) ?? porDefecto;
}

function sumar(mapa: Map<string, Acumulado>, clave: string, tarifa: TarifaVigente, etiqueta: string, cantidad: number, parte?: Parte) {
  if (cantidad <= 0) return;
  let actual = mapa.get(clave);
  if (actual) actual.cantidad += cantidad;
  else {
    actual = { tarifa, etiqueta, cantidad, partes: new Map() };
    mapa.set(clave, actual);
  }
  if (!parte) return;
  const previa = actual.partes.get(parte.clave);
  if (previa) previa.cantidad += parte.cantidad;
  else actual.partes.set(parte.clave, { ...parte });
}

function ordenados(mapa: Map<string, Acumulado>) {
  return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, acumulado]) => acumulado);
}

function desgloseDe(acumulado: Acumulado, minimoPartes: number, comparar?: (a: Parte, b: Parte) => number): Pick<ItemAutomatico, 'desglose'> {
  if (acumulado.partes.size < minimoPartes) return {};
  const partes = [...acumulado.partes.values()];
  if (comparar) partes.sort(comparar);
  return { desglose: partes.map(({ etiqueta, cantidad }) => ({ etiqueta, cantidad })) };
}

function item(tipo: TipoItemProforma, descripcion: string, acumulado: Acumulado, desglose: Pick<ItemAutomatico, 'desglose'> = {}): ItemAutomatico {
  return { tipo, descripcion, cantidad: acumulado.cantidad, tarifaId: acumulado.tarifa.id, ...desglose };
}

/**
 * Calcula los ítems de una proforma solo desde los cierres vigentes de Diseño y Lista (R-H15) y las
 * tarifas vigentes (R-I28). Cobra el producto de cada grupo (con el desglose de sus tallas), la tela y el cuello,
 * los acabados (una vez por prenda que lo lleva), el recargo de talla (con el desglose por producto cuando hay
 * más de uno) y el de arquero (tarifa `ADICIONAL` `ARQUERO_<producto>`), y lista los obsequios y las muestras
 * con su tarifa `ADICIONAL` (`OBSEQUIO`, `MUESTRA`; habitualmente a 0). Lo que no tiene tarifa (un arquero sin
 * recargo, un obsequio o una muestra sin precio) se devuelve como advertencia (D-33). El orden de los ítems es
 * el de las proformas emitidas: producto, tela, cuello, acabado, recargo de talla, arquero, obsequio y muestra.
 */
export function calcularItemsAutomaticos(
  lista: ListaSnapshot,
  diseno: DisenoSnapshot,
  tarifas: TarifaVigente[],
  camisetasPorProducto: Map<string, number>,
): ResultadoCalculo {
  const tarifaDe = (tipo: TipoTarifa, concepto: string) =>
    tarifas.find((tarifa) => tarifa.tipo === tipo && tarifa.concepto === concepto);
  const multiplicador = (tarifa: TarifaVigente, productoCodigo: string) =>
    tarifa.base === BaseTarifa.CAMISETA ? camisetasPorProducto.get(productoCodigo) ?? 0 : 1;

  const productos = new Map<string, Acumulado>();
  const tallas = new Map<string, Acumulado>();
  const telas = new Map<string, Acumulado>();
  const cuellos = new Map<string, Acumulado>();
  const arqueros = new Map<string, Acumulado>();
  const tallasObsequio = new Map<string, Acumulado>();
  const sinCobro = new Map<string, Acumulado>();
  const acabados = new Map<string, Acumulado>();
  const sinTarifaProducto = new Set<string>();
  const noFacturadas = new Map<string, number>();
  const arquerosSinRecargo = new Map<string, number>();
  let ventas = 0;
  let camisetasDeRegaloRegistradas = 0;
  const telaDelPedido: ValorSnapshot | null = lista.telaPedido
    ? { atributoCodigo: ATRIBUTO_TELA, valorCodigo: lista.telaPedido.codigo, valorEtiqueta: lista.telaPedido.etiqueta }
    : null;

  for (const grupo of lista.grupos) {
    for (const participante of grupo.participantes) {
      for (const prenda of participante.prendas) {
        const producto = prenda.producto ?? grupo.producto;
        if (prenda.tipoPrenda !== 'VENTA') {
          const etiqueta = ETIQUETA_SIN_COBRO[prenda.tipoPrenda];
          const tarifaSinCobro = etiqueta ? tarifaDe(TipoTarifa.ADICIONAL, prenda.tipoPrenda) : undefined;
          if (tarifaSinCobro) sumar(sinCobro, prenda.tipoPrenda, tarifaSinCobro, etiqueta, 1);
          else noFacturadas.set(prenda.tipoPrenda, (noFacturadas.get(prenda.tipoPrenda) ?? 0) + 1);
          if (prenda.tipoPrenda === 'OBSEQUIO' && (camisetasPorProducto.get(producto.codigo) ?? 0) > 0) {
            camisetasDeRegaloRegistradas++;
            const tarifaTallaObsequio = tarifaDe(TipoTarifa.TALLA, prenda.talla.codigo);
            if (tarifaTallaObsequio && tarifaTallaObsequio.valor.gt(0)) {
              sumar(tallasObsequio, prenda.talla.codigo, tarifaTallaObsequio, prenda.talla.etiqueta, multiplicador(tarifaTallaObsequio, producto.codigo));
            }
          }
          continue;
        }
        ventas++;

        const codigo = producto.codigo;
        const tarifaProducto = tarifaDe(TipoTarifa.PRODUCTO, codigo);
        if (!tarifaProducto) {
          sinTarifaProducto.add(codigo);
          continue;
        }
        sumar(productos, codigo, tarifaProducto, producto.nombre, 1, {
          clave: prenda.talla.codigo,
          etiqueta: prenda.talla.etiqueta ?? prenda.talla.codigo,
          cantidad: 1,
        });

        const mangaCorta = valorEfectivo(prenda, diseno, ATRIBUTO_MANGA)?.valorCodigo === VALOR_MANGA_CORTA;
        if (prenda.esArquero && !mangaCorta) {
          const tarifaArquero = tarifaDe(TipoTarifa.ADICIONAL, `${PREFIJO_TARIFA_ARQUERO}${codigo}`);
          if (tarifaArquero && tarifaArquero.valor.gt(0)) {
            sumar(arqueros, codigo, tarifaArquero, producto.nombre, 1);
          } else {
            arquerosSinRecargo.set(codigo, (arquerosSinRecargo.get(codigo) ?? 0) + 1);
          }
        }

        const tarifaTalla = tarifaDe(TipoTarifa.TALLA, prenda.talla.codigo);
        if (tarifaTalla && tarifaTalla.valor.gt(0)) {
          const cantidadTalla = multiplicador(tarifaTalla, codigo);
          sumar(tallas, prenda.talla.codigo, tarifaTalla, prenda.talla.etiqueta, cantidadTalla, {
            clave: codigo,
            etiqueta: producto.nombre ?? producto.codigo,
            cantidad: cantidadTalla,
          });
        }

        const tela = valorEfectivo(prenda, diseno, ATRIBUTO_TELA, telaDelPedido);
        const tarifaTela = tela && tarifaDe(TipoTarifa.TELA, tela.valorCodigo);
        if (tela && tarifaTela && tarifaTela.valor.gt(0)) {
          sumar(telas, tela.valorCodigo, tarifaTela, tela.valorEtiqueta, codigo === CODIGO_PRODUCTO_MANGAS ? 1 : multiplicador(tarifaTela, codigo));
        }

        const cuello = valorEfectivo(prenda, diseno, ATRIBUTO_CUELLO);
        const tarifaCuello = cuello && tarifaDe(TipoTarifa.CUELLO, cuello.valorCodigo);
        if (cuello && tarifaCuello && tarifaCuello.valor.gt(0)) {
          sumar(cuellos, cuello.valorCodigo, tarifaCuello, cuello.valorEtiqueta, multiplicador(tarifaCuello, codigo));
        }

        const acabado = valorEfectivo(prenda, diseno, ATRIBUTO_ACABADO);
        const tarifaAcabado = acabado && tarifaDe(TipoTarifa.ACABADO, acabado.valorCodigo);
        if (acabado && tarifaAcabado && tarifaAcabado.valor.gt(0)) {
          sumar(acabados, acabado.valorCodigo, tarifaAcabado, acabado.valorEtiqueta, multiplicador(tarifaAcabado, codigo));
        }
      }
    }
  }

  if (sinTarifaProducto.size) {
    throw new BadRequestException(
      `Falta la tarifa vigente de tipo PRODUCTO para: ${[...sinTarifaProducto].sort().join(', ')}. Créela en el catálogo de tarifas o arme la proforma a mano.`,
    );
  }
  if (!ventas) throw new BadRequestException('La Lista cerrada no tiene prendas de venta que cobrar.');

  const items: ItemAutomatico[] = [
    ...[...productos.values()].map((a) => item(TipoItemProforma.PRODUCTO, a.etiqueta, a, desgloseDe(a, 1, compararTallas))),
    ...ordenados(telas).map((a) => item(TipoItemProforma.RECARGO, `Tela ${a.etiqueta}`, a)),
    ...ordenados(cuellos).map((a) => item(TipoItemProforma.RECARGO, `Cuello ${a.etiqueta}`, a)),
    ...ordenados(acabados).map((a) => item(TipoItemProforma.ADICIONAL, a.etiqueta, a)),
    ...ordenados(tallas)
      .sort((a, b) => compararTallas({ ...a, clave: a.tarifa.concepto }, { ...b, clave: b.tarifa.concepto }))
      .map((a) => item(TipoItemProforma.RECARGO, `Recargo ${a.etiqueta}`, a, desgloseDe(a, 2))),
    ...ordenados(arqueros).map((a) => item(TipoItemProforma.RECARGO, `Recargo arquero ${a.etiqueta}`, a)),
    ...ordenados(tallasObsequio)
      .sort((a, b) => compararTallas({ ...a, clave: a.tarifa.concepto }, { ...b, clave: b.tarifa.concepto }))
      .map((a) => item(TipoItemProforma.RECARGO, `Recargo ${a.etiqueta} camiseta de regalo`, a)),
    ...ordenados(sinCobro).map((a) => item(TipoItemProforma.ADICIONAL, a.etiqueta, a)),
  ];

  const regalo = itemsDeRegalo(
    { regalos: acuerdosDeRegalo(lista.regalos), camisetasDeRegaloRegistradas },
    tarifas,
  );
  items.push(...regalo.items);

  const advertencias: string[] = [...regalo.advertencias];
  for (const [tipo, cantidad] of [...noFacturadas.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    advertencias.push(`${cantidad} prenda(s) de tipo ${tipo} no se cobraron: defina su tratamiento comercial a mano.`);
  }
  for (const [codigo, cantidad] of [...arquerosSinRecargo.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    advertencias.push(
      `${cantidad} prenda(s) de arquero de ${codigo} se cobraron al precio del producto base: no hay tarifa ADICIONAL ${PREFIJO_TARIFA_ARQUERO}${codigo}; revise si lleva un precio propio.`,
    );
  }
  return { items, advertencias };
}
