import { TipoRegalo } from '@prisma/client';

export const ANCHO_PARTE_BANDEROLA_CM = 180;
export const LARGO_PARTE_BANDEROLA_CM = 100;

export type EstadoBanderola = 'EN_ESPERA_DE_REFERENCIA' | 'REFERENCIA_LISTA' | 'PARTE_REGISTRADA';

export interface BanderolaFila {
  numero: number;
  contenido: string | null;
  referenciaUrl: string | null;
}

export interface ParteDeBanderola {
  id: string;
  banderolaNumero: number | null;
  imagenPreviewUrl: string | null;
}

export interface ResumenBanderola {
  numero: number;
  contenido: string | null;
  tieneReferencia: boolean;
  parteId: string | null;
  parteTienePreview: boolean;
  estado: EstadoBanderola;
}

type LectorBanderolas = {
  regaloAcordado: { findFirst(args: { where: { pedidoId: string; tipo: TipoRegalo }; select: { cantidad: true } }): Promise<{ cantidad: number } | null> };
  banderolaRegalo: { findMany(args: { where: { pedidoId: string }; orderBy: { numero: 'asc' } }): Promise<BanderolaFila[]> };
};

/** Cantidad de banderolas acordadas como regalo; cada una se trata individualmente con su referencia y su parte. */
export async function cantidadDeBanderolas(db: Pick<LectorBanderolas, 'regaloAcordado'>, pedidoId: string) {
  const acordado = await db.regaloAcordado.findFirst({ where: { pedidoId, tipo: TipoRegalo.BANDEROLA }, select: { cantidad: true } });
  return acordado?.cantidad ?? 0;
}

const esParteDeBanderola = (parte: ParteDeBanderola) => typeof parte.banderolaNumero === 'number';

export function resumirBanderolas(cantidad: number, filas: BanderolaFila[], partes: ParteDeBanderola[]): ResumenBanderola[] {
  return Array.from({ length: cantidad }, (_, indice) => {
    const numero = indice + 1;
    const fila = filas.find((candidata) => candidata.numero === numero);
    const parte = partes.find((candidata) => candidata.banderolaNumero === numero);
    const tieneReferencia = Boolean(fila?.referenciaUrl);
    const estado: EstadoBanderola = parte ? 'PARTE_REGISTRADA' : tieneReferencia ? 'REFERENCIA_LISTA' : 'EN_ESPERA_DE_REFERENCIA';
    return {
      numero,
      contenido: fila?.contenido ?? null,
      tieneReferencia,
      parteId: parte?.id ?? null,
      parteTienePreview: Boolean(parte?.imagenPreviewUrl),
      estado,
    };
  });
}

/** Lo que falta para enviar o aprobar una preparación: la referencia de Recepción y la parte con vista previa de cada banderola. */
export function faltantesDeBanderolas(resumen: ResumenBanderola[], partes: ParteDeBanderola[]): string[] {
  const faltantes: string[] = [];
  for (const banderola of resumen) {
    if (!banderola.tieneReferencia) faltantes.push(`Falta la referencia del cliente de la banderola ${banderola.numero}.`);
    if (!banderola.parteId) faltantes.push(`Falta la parte de preparación de la banderola ${banderola.numero}.`);
    else if (!banderola.parteTienePreview) faltantes.push(`Falta la vista previa de la parte de la banderola ${banderola.numero}.`);
  }
  const vigentes = new Set(resumen.map((banderola) => banderola.numero));
  for (const parte of partes) {
    if (esParteDeBanderola(parte) && !vigentes.has(parte.banderolaNumero!)) {
      faltantes.push(`La parte de la banderola ${parte.banderolaNumero} corresponde a una banderola que ya no está acordada; elimínela.`);
    }
  }
  return faltantes;
}

export async function cargarFaltantesDeBanderolas(db: LectorBanderolas, pedidoId: string, partes: ParteDeBanderola[]) {
  const cantidad = await cantidadDeBanderolas(db, pedidoId);
  if (cantidad === 0 && !partes.some(esParteDeBanderola)) return [];
  const filas = await db.banderolaRegalo.findMany({ where: { pedidoId }, orderBy: { numero: 'asc' } });
  return faltantesDeBanderolas(resumirBanderolas(cantidad, filas, partes), partes);
}
