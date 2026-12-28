import { corteEfectivo } from '../../../core/utils/corte-efectivo';
import { compararCodigosTalla } from '../../1-nucleo-comercial/comercial/calculo-proforma';
import { DisenoCerrado, ListaCerrada, telaEfectiva } from './referencia-aceptada';

/**
 * Fila de la tabla «Participantes y prendas» de Preparación. Sale de la versión cerrada de la Lista de la preparación, no de las
 * prendas vivas: una talla, un nombre o un número que Recepción cambie después de la aceptación no aparece aquí.
 * Los datos que un cierre antiguo no guardó llegan como `null`.
 */
export interface FilaReferencia {
  grupoNombre: string | null;
  participanteNombre: string | null;
  productoNombre: string | null;
  disenoNombre: string | null;
  tallaEtiqueta: string | null;
  tallaShortEtiqueta: string | null;
  numero: string | null;
  nombreEnPrenda: string | null;
  genero: string | null;
  esArquero: boolean;
  tipoPrenda: string | null;
  tela: string | null;
  telaEsExcepcion: boolean;
  telaShort: string | null;
  telaShortEsExcepcion: boolean;
  corte: string | null;
  corteEsExcepcion: boolean;
  observaciones: string | null;
}

interface FilaOrdenable {
  fila: FilaReferencia;
  codigoTalla: string;
}

const textoOpcional = (valor: string | null | undefined) => valor?.trim() || null;

function ordenar(a: FilaOrdenable, b: FilaOrdenable) {
  return (
    (a.fila.disenoNombre ?? '').localeCompare(b.fila.disenoNombre ?? '') ||
    compararCodigosTalla(a.codigoTalla, b.codigoTalla) ||
    (a.fila.nombreEnPrenda ?? '').localeCompare(b.fila.nombreEnPrenda ?? '')
  );
}

/** Una fila por prenda de la versión cerrada, ordenada por diseño, talla y nombre. El corte congelado manda; en cierres antiguos se deriva. */
export function filasDeReferencia(lista: ListaCerrada, diseno: DisenoCerrado = {}, productosConShort: ReadonlySet<string> = new Set()): FilaReferencia[] {
  const configuraciones = new Map((diseno.datos?.disenos ?? []).map((item) => [item.id, item.configuracion]));
  const filas: FilaOrdenable[] = [];
  for (const grupo of lista.datos?.grupos ?? []) {
    for (const participante of grupo.participantes) {
      for (const prenda of participante.prendas) {
        const derivado = prenda.corte === undefined ? corteEfectivo(prenda.excepciones, grupo.corte) : null;
        const corte = prenda.corte !== undefined ? prenda.corte : derivado;
        const configuracion = prenda.diseno ? configuraciones.get(prenda.diseno.id) : undefined;
        const tela = telaEfectiva(prenda, configuracion, 'TELA', lista.datos?.telaPedido);
        const telaShort = productosConShort.has((prenda.producto ?? grupo.producto).codigo)
          ? telaEfectiva(prenda, configuracion, 'TELA_SHORT', undefined)
          : null;
        filas.push({
          codigoTalla: prenda.talla?.codigo ?? '',
          fila: {
            grupoNombre: grupo.nombre ?? null,
            participanteNombre: participante.nombrePersona ?? null,
            productoNombre: (prenda.producto ?? grupo.producto).nombre ?? null,
            disenoNombre: prenda.diseno?.nombre ?? null,
            tallaEtiqueta: prenda.talla?.etiqueta ?? null,
            tallaShortEtiqueta: prenda.tallaShort?.etiqueta ?? null,
            numero: textoOpcional(prenda.numero),
            nombreEnPrenda: textoOpcional(prenda.nombreEnPrenda),
            genero: prenda.genero ?? null,
            esArquero: Boolean(prenda.esArquero),
            tipoPrenda: prenda.tipoPrenda ?? null,
            tela: tela?.etiqueta ?? null,
            telaEsExcepcion: tela?.esExcepcion ?? false,
            telaShort: telaShort?.etiqueta ?? null,
            telaShortEsExcepcion: telaShort?.esExcepcion ?? false,
            corte: corte?.etiqueta ?? null,
            corteEsExcepcion: prenda.corte !== undefined ? Boolean(prenda.corteEsExcepcion) : (derivado?.esExcepcion ?? false),
            observaciones: textoOpcional(prenda.observaciones),
          },
        });
      }
    }
  }
  return filas.sort(ordenar).map(({ fila }) => fila);
}
