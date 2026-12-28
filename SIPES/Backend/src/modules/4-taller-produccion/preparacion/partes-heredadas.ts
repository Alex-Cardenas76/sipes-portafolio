import { Prisma } from '@prisma/client';

type ParteAnterior = {
  id: string;
  numero: number;
  tipo: string;
  telaValorId: string | null;
  anchoCm: number;
  largoCm: number;
  imagenPreviewUrl: string | null;
  banderolaNumero: number | null;
};

/**
 * Copia una parte técnica de la preparación que una reapertura invalidó. La copia queda pendiente de verificación: el diseñador
 * debe confirmarla o corregirla antes de enviar la nueva preparación a revisión, y no hereda ninguna aprobación. La vista
 * previa se comparte con la parte original, por eso no se borra del almacenamiento al reemplazar o eliminar la copia.
 */
export function partesHeredadas(preparacionId: string, parte: ParteAnterior): Prisma.PreparacionParteUncheckedCreateInput {
  return {
    preparacionProduccionId: preparacionId,
    numero: parte.numero,
    tipo: parte.tipo,
    telaValorId: parte.telaValorId,
    anchoCm: parte.anchoCm,
    largoCm: parte.largoCm,
    banderolaNumero: parte.banderolaNumero,
    imagenPreviewUrl: parte.imagenPreviewUrl,
    imagenPreviewCompartida: parte.imagenPreviewUrl !== null,
    heredadaDeParteId: parte.id,
    pendienteVerificacion: true,
  };
}
