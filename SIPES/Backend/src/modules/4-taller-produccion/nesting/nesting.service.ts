import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { TallerStorageService } from '../taller-storage.service';
import { ActualizarNestingDto, CrearNestingDto, CrearParteNestingDto } from './dto/nesting.dto';

const detalle = {
  tela: { select: { id: true, codigo: true, etiqueta: true } },
  partes: {
    orderBy: { numeroParte: 'asc' as const },
    include: {
      pedido: { select: { id: true, codigo: true } },
      preparacionProduccionDetalle: { select: { id: true, disenoId: true, diseno: { select: { id: true, nombre: true } } } },
      preparacionParte: { select: { id: true, numero: true, anchoCm: true, largoCm: true } },
    },
  },
};

@Injectable()
export class NestingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly archivos: TallerStorageService,
  ) {}

  private conConsumo<T extends { largoTotalCm: number; partes: Array<{ anchoCm: number; largoCm: number; pedido: { id: string; codigo: string } }> }>(nesting: T) {
    const areaTotal = nesting.partes.reduce((suma, parte) => suma + parte.anchoCm * parte.largoCm, 0);
    const porPedido = new Map<string, { pedidoId: string; pedidoCodigo: string; partes: number; areaCm2: number }>();
    for (const parte of nesting.partes) {
      const actual = porPedido.get(parte.pedido.id) ?? { pedidoId: parte.pedido.id, pedidoCodigo: parte.pedido.codigo, partes: 0, areaCm2: 0 };
      actual.partes += 1;
      actual.areaCm2 += parte.anchoCm * parte.largoCm;
      porPedido.set(parte.pedido.id, actual);
    }
    const consumoPorPedido = [...porPedido.values()].map((consumo) => ({
      ...consumo,
      largoProporcionalCm: areaTotal ? Math.round((nesting.largoTotalCm * consumo.areaCm2) / areaTotal) : 0,
    }));
    return { ...nesting, areaPartesCm2: areaTotal, consumoPorPedido };
  }

  async crear(dto: CrearNestingDto, preview: Express.Multer.File | undefined, actor: ActorCambio) {
    const tela = await this.prisma.valorAtributo.findFirst({
      where: { id: dto.telaId, activo: true, atributo: { codigo: { equals: 'TELA', mode: 'insensitive' } } },
      select: { id: true },
    });
    if (!tela) throw new BadRequestException('La tela debe ser un valor activo del atributo TELA.');
    const almacenado = preview ? await this.archivos.subirPreview('nesting', preview) : null;
    try {
      const nesting = await this.prisma.nesting.create({
        data: {
          codigo: sanitizarTexto(dto.codigo).trim(),
          telaId: dto.telaId,
          anchoImpresionCm: dto.anchoImpresionCm ?? 180,
          largoTotalCm: dto.largoTotalCm,
          imagenPreviewUrl: almacenado?.referencia ?? null,
          creadoPorId: actor.usuarioId,
        },
        select: { id: true },
      });
      return this.obtener(nesting.id);
    } catch (error) {
      if (almacenado) await this.archivos.eliminar(almacenado.referencia).catch(() => undefined);
      throw error;
    }
  }

  async listar(filtro: { pedidoId?: string; telaId?: string }) {
    const nestings = await this.prisma.nesting.findMany({
      where: {
        ...(filtro.telaId ? { telaId: filtro.telaId } : {}),
        ...(filtro.pedidoId ? { partes: { some: { pedidoId: filtro.pedidoId } } } : {}),
      },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      take: 200,
      include: detalle,
    });
    return nestings.map((nesting) => this.conConsumo(nesting));
  }

  async obtener(id: string) {
    const nesting = await this.prisma.nesting.findUnique({ where: { id }, include: detalle });
    if (!nesting) throw new NotFoundException('Nesting no encontrado.');
    return this.conConsumo(nesting);
  }

  async actualizar(id: string, dto: ActualizarNestingDto) {
    await this.obtener(id);
    await this.prisma.nesting.update({ where: { id }, data: { largoTotalCm: dto.largoTotalCm } });
    return this.obtener(id);
  }

  async enlacePreview(id: string) {
    const nesting = await this.prisma.nesting.findUnique({ where: { id }, select: { imagenPreviewUrl: true } });
    if (!nesting) throw new NotFoundException('Nesting no encontrado.');
    if (!nesting.imagenPreviewUrl) throw new NotFoundException('El nesting no tiene preview.');
    return this.archivos.firmar(nesting.imagenPreviewUrl);
  }

  async agregarParte(id: string, dto: CrearParteNestingDto, actor: ActorCambio) {
    await this.obtener(id);
    if (!!dto.preparacionParteId === !!dto.preparacionProduccionDetalleId) throw new BadRequestException('Indica una parte TIF aprobada o un detalle histórico.');
    const pedido = await this.prisma.pedido.findUnique({ where: { id: dto.pedidoId }, select: { id: true } });
    if (!pedido) throw new BadRequestException('El pedido de la parte no existe.');
    const parteAprobada = dto.preparacionParteId ? await this.prisma.preparacionParte.findUnique({ where: { id: dto.preparacionParteId }, include: { preparacionProduccion: true } }) : null;
    if (dto.preparacionParteId && (!parteAprobada || parteAprobada.preparacionProduccion.estado !== 'APROBADA' || parteAprobada.preparacionProduccion.pedidoId !== dto.pedidoId || parteAprobada.tipo !== 'TELA')) throw new BadRequestException('La parte TIF debe estar aprobada y pertenecer al pedido.');
    if (!parteAprobada && (!dto.anchoCm || !dto.largoCm)) throw new BadRequestException('El detalle histórico exige ancho y largo.');
    await this.auditoria.transaccion(dto.pedidoId, actor, async (tx) => {
      const numeroParte = dto.numeroParte ?? ((await tx.nestingParte.aggregate({ where: { nestingId: id }, _max: { numeroParte: true } }))._max.numeroParte ?? 0) + 1;
      await tx.nestingParte.create({
        data: {
          nestingId: id,
          pedidoId: dto.pedidoId,
          preparacionProduccionDetalleId: dto.preparacionProduccionDetalleId ?? null,
          ...(dto.preparacionParteId ? { preparacionParteId: dto.preparacionParteId } : {}),
          numeroParte,
          anchoCm: parteAprobada?.anchoCm ?? dto.anchoCm!,
          largoCm: parteAprobada?.largoCm ?? dto.largoCm!,
          esRib: parteAprobada ? false : dto.esRib ?? false,
        },
      });
    });
    return this.obtener(id);
  }

  async quitarParte(id: string, parteId: string, actor: ActorCambio) {
    const parte = await this.prisma.nestingParte.findFirst({ where: { id: parteId, nestingId: id }, select: { id: true, pedidoId: true } });
    if (!parte) throw new NotFoundException('La parte no pertenece al nesting.');
    await this.auditoria.transaccion(parte.pedidoId, actor, async (tx) => {
      await tx.nestingParte.delete({ where: { id: parteId } });
    });
    return this.obtener(id);
  }
}
