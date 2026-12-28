import { EstadoPedido, EstadoProforma, Prisma, TipoDocumentoComercial } from '@prisma/client';
import { EntregaDeDocumento } from './documento-confirmacion';

const ESTADOS_QUE_ADMITEN_REEMISION: EstadoPedido[] = [EstadoPedido.EN_REVISION, EstadoPedido.EN_DISENO];
const CAMPOS_FIRMADOS: Array<keyof EntregaDeDocumento> = ['modalidad', 'persona', 'telefono', 'lugar', 'provincia', 'distrito'];

export async function confirmacionAfectadaPorEntrega(
  tx: Prisma.TransactionClient,
  pedidoId: string,
  nuevos: EntregaDeDocumento,
): Promise<string | null> {
  const pedido = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
  if (!pedido || !ESTADOS_QUE_ADMITEN_REEMISION.includes(pedido.estado)) return null;
  const firmada = await tx.proforma.findFirst({
    where: { pedidoId, tipo: TipoDocumentoComercial.CONFIRMACION, estado: EstadoProforma.FIRMADA },
    select: { id: true, documentoCongelado: true },
  });
  const firmados = (firmada?.documentoCongelado as { entrega?: EntregaDeDocumento } | null)?.entrega;
  if (!firmada || !firmados) return null;
  const cambio = CAMPOS_FIRMADOS.some((campo) => Boolean(firmados[campo]) && firmados[campo] !== nuevos[campo]);
  return cambio ? firmada.id : null;
}
