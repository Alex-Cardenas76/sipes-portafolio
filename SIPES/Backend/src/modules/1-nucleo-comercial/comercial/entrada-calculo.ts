import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { cierresVigentes, CierresVigentes } from '../../../core/utils/cierres-vigentes';
import { calcularItemsAutomaticos, DisenoSnapshot, ListaSnapshot, ResultadoCalculo, TarifaVigente } from './calculo-proforma';

export interface EntradaCalculo {
  cierres: CierresVigentes;
  lista: ListaSnapshot;
  diseno: DisenoSnapshot;
  tarifas: TarifaVigente[];
  camisetasPorProducto: Map<string, number>;
}

/** Lee los cierres vigentes de Diseño y Lista y las tarifas vigentes: todo lo que el cálculo automático necesita. */
export async function cargarEntradaCalculo(prisma: PrismaService, pedidoId: string): Promise<EntradaCalculo> {
  const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
  if (!pedido) throw new NotFoundException('Pedido no encontrado.');

  const cierres = await cierresVigentes(prisma, pedidoId);
  const versiones = await prisma.versionBloque.findMany({
    where: { id: { in: [cierres.diseno.id, cierres.lista.id] } },
    select: { id: true, contenido: true },
  });
  const contenido = (id: string) => (versiones.find((version) => version.id === id)?.contenido ?? {}) as { datos?: object };
  const lista = (contenido(cierres.lista.id).datos ?? { grupos: [] }) as ListaSnapshot;
  const diseno = (contenido(cierres.diseno.id).datos ?? { disenos: [] }) as DisenoSnapshot;

  const codigos = [...new Set(lista.grupos.flatMap((grupo) =>
      grupo.participantes.flatMap((participante) => participante.prendas.map((prenda) => (prenda.producto ?? grupo.producto).codigo)),
    ))];
  const [tarifas, productos] = await Promise.all([
    prisma.tarifa.findMany({
      where: { activo: true, vigenteHasta: null },
      select: { id: true, tipo: true, concepto: true, valor: true, base: true },
    }),
    prisma.tipoProducto.findMany({ where: { codigo: { in: codigos } }, select: { codigo: true, cantidadCamisetas: true } }),
  ]);
  const camisetasPorProducto = new Map(productos.map((producto) => [producto.codigo, producto.cantidadCamisetas]));

  return { cierres, lista, diseno, tarifas, camisetasPorProducto };
}

export function calcularConEntrada(entrada: EntradaCalculo): ResultadoCalculo {
  return calcularItemsAutomaticos(entrada.lista, entrada.diseno, entrada.tarifas, entrada.camisetasPorProducto);
}
