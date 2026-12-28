import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPreparacionProduccion } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { TallerStorageService } from '../taller-storage.service';
import { cantidadDeBanderolas, resumirBanderolas } from './banderola-regalo';
import { GuardarBanderolaDto } from './dto/banderola.dto';

const ESTADOS_PREPARACION_VIGENTE = [
  EstadoPreparacionProduccion.BORRADOR,
  EstadoPreparacionProduccion.PARA_REVISION,
  EstadoPreparacionProduccion.OBSERVADA,
  EstadoPreparacionProduccion.APROBADA,
];

@Injectable()
export class BanderolasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly archivos: TallerStorageService,
  ) {}

  private async exigirPedido(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
  }

  private preparacionVigente(pedidoId: string) {
    return this.prisma.preparacionProduccion.findFirst({
      where: { pedidoId, estado: { in: ESTADOS_PREPARACION_VIGENTE } },
      orderBy: { numero: 'desc' },
      select: { id: true, estado: true, partes: { where: { banderolaNumero: { not: null } }, select: { id: true, banderolaNumero: true, imagenPreviewUrl: true } } },
    });
  }

  async obtener(pedidoId: string) {
    await this.exigirPedido(pedidoId);
    const [cantidad, filas, preparacion] = await Promise.all([
      cantidadDeBanderolas(this.prisma, pedidoId),
      this.prisma.banderolaRegalo.findMany({ where: { pedidoId }, orderBy: { numero: 'asc' } }),
      this.preparacionVigente(pedidoId),
    ]);
    return { pedidoId, cantidad, banderolas: resumirBanderolas(cantidad, filas, preparacion?.partes ?? []) };
  }

  /**
   * Registra el contenido y la imagen de referencia de una banderola acordada. No es parte de un bloque: se puede hacer después de
   * aceptar la confirmación y no exige una confirmación nueva. Con la preparación en revisión hay que observarla primero, y desde
   * que se aprueba la referencia queda bloqueada (lo impide también la base).
   */
  async guardar(pedidoId: string, numero: number, dto: GuardarBanderolaDto, referencia: Express.Multer.File | undefined, actor: ActorCambio) {
    await this.exigirPedido(pedidoId);
    if (numero < 1) throw new BadRequestException('El número de la banderola debe ser 1 o mayor.');
    const registradoPorId = actor.usuarioId;
    if (!registradoPorId) throw new BadRequestException('Solo un usuario puede registrar la banderola.');
    const contenido = sanitizarTexto(dto.contenido)?.trim() || null;
    if (!referencia && contenido === null) throw new BadRequestException('Indique el contenido de la banderola o adjunte su imagen de referencia.');

    const cantidad = await cantidadDeBanderolas(this.prisma, pedidoId);
    if (numero > cantidad) throw new ConflictException(`El pedido no tiene acordada la banderola ${numero}.`);
    const preparacion = await this.preparacionVigente(pedidoId);
    if (preparacion?.estado === EstadoPreparacionProduccion.APROBADA) {
      throw new ConflictException('La preparación ya está aprobada; la referencia de la banderola no se puede cambiar.');
    }
    if (referencia && preparacion?.estado === EstadoPreparacionProduccion.PARA_REVISION) {
      throw new ConflictException('La preparación está en revisión: obsérvela con el motivo antes de cambiar la referencia de la banderola.');
    }

    const almacenada = referencia ? await this.archivos.subirPreview('banderola', referencia) : null;
    const anterior = await this.prisma.banderolaRegalo.findUnique({ where: { pedidoId_numero: { pedidoId, numero } }, select: { referenciaUrl: true } });
    try {
      await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        const datos = { ...(contenido !== null ? { contenido } : {}), ...(almacenada ? { referenciaUrl: almacenada.referencia } : {}) };
        await tx.banderolaRegalo.upsert({
          where: { pedidoId_numero: { pedidoId, numero } },
          create: { pedidoId, numero, registradoPorId, ...datos },
          update: datos,
        });
        if (almacenada && preparacion) {
          // La vista previa anterior al cambio no se puede aprobar como vigente: Diseño debe revisarla y volver a enviar.
          await tx.preparacionParte.updateMany({
            where: { preparacionProduccionId: preparacion.id, banderolaNumero: numero },
            data: { pendienteVerificacion: true },
          });
        }
      });
    } catch (error) {
      if (almacenada) await this.archivos.eliminar(almacenada.referencia).catch(() => undefined);
      traducirErrorDeRegla(error);
    }
    if (almacenada && anterior?.referenciaUrl) await this.archivos.eliminar(anterior.referenciaUrl).catch(() => undefined);
    return this.obtener(pedidoId);
  }

  async enlaceReferencia(pedidoId: string, numero: number) {
    const fila = await this.prisma.banderolaRegalo.findUnique({ where: { pedidoId_numero: { pedidoId, numero } }, select: { referenciaUrl: true } });
    if (!fila?.referenciaUrl) throw new NotFoundException('La banderola todavía no tiene imagen de referencia.');
    return this.archivos.firmar(fila.referenciaUrl);
  }
}
