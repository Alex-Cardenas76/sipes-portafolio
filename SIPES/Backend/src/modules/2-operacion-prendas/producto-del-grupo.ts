import { BadRequestException } from '@nestjs/common';

export function idsProductoDelGrupo(grupo: { tipoProductoId: string; productosPermitidosIds?: string[] }): string[] {
  return grupo.productosPermitidosIds?.length ? grupo.productosPermitidosIds : [grupo.tipoProductoId];
}

export function productoDelGrupo(
  grupo: { tipoProductoId: string; productosPermitidosIds?: string[] },
  elegido?: string | null,
): string {
  const permitidos = grupo.productosPermitidosIds ?? [];
  if (!permitidos.length) {
    if (elegido != null && elegido !== grupo.tipoProductoId) {
      throw new BadRequestException('El producto no coincide con el producto fijo del grupo.');
    }
    return grupo.tipoProductoId;
  }
  if (!elegido || !permitidos.includes(elegido)) {
    throw new BadRequestException('Elige uno de los productos permitidos del grupo.');
  }
  return elegido;
}
