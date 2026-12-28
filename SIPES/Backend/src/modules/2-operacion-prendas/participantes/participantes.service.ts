import { eliminarDatosPrendas } from '../eliminar-datos-prendas';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { CreateParticipanteDto } from './dto/create-participante.dto';
import { UpdateParticipanteDto } from './dto/update-participante.dto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

@Injectable()
export class ParticipantesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async crearEnGrupo(grupoId: string, dto: CreateParticipanteDto, actor: ActorCambio) {
    const nombre = sanitizarTexto(dto.nombrePersona)?.trim();
    if (!nombre) throw new BadRequestException('El nombre del participante no puede quedar vacío.');
    const grupo = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
      select: { id: true, pedidoId: true },
    });
    if (!grupo) throw new NotFoundException('Grupo no encontrado.');

    return this.auditoria.transaccion(grupo.pedidoId, actor, async (tx) => {
      return tx.participante.create({
        data: { grupoId, nombrePersona: nombre },
      });
    });
  }

  async listarPorGrupo(grupoId: string) {
    return this.prisma.participante.findMany({
      where: { grupoId },
      orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }],
      include: {
        prendas: {
          orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }],
          include: {
            talla: true,
            tallaShort: true,
            tipoProducto: true,
            diseno: true,
            personalizaciones: { include: { ubicacion: true } },
            excepciones: { include: { atributo: true, valor: true } },
          },
        },
      },
    });
  }

  async obtener(id: string) {
    const participante = await this.prisma.participante.findUnique({
      where: { id },
      include: {
        grupo: { include: { tipoProducto: true } },
        prendas: {
          orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }],
          include: {
            talla: true,
            tallaShort: true,
            tipoProducto: true,
            diseno: true,
            personalizaciones: { include: { ubicacion: true } },
            excepciones: { include: { atributo: true, valor: true } },
          },
        },
      },
    });
    if (!participante) throw new NotFoundException('Participante no encontrado.');
    return participante;
  }

  async actualizar(id: string, dto: UpdateParticipanteDto, actor: ActorCambio) {
    const nombre = sanitizarTexto(dto.nombrePersona)?.trim();
    if (!nombre) throw new BadRequestException('El nombre del participante no puede quedar vacío.');
    const participante = await this.prisma.participante.findUnique({
      where: { id },
      select: { grupo: { select: { pedidoId: true } } },
    });
    if (!participante) throw new NotFoundException('Participante no encontrado.');
    return this.auditoria.transaccion(participante.grupo.pedidoId, actor, async (tx) => {
      return tx.participante.update({
        where: { id },
        data: { nombrePersona: nombre },
      });
    });
  }

  async eliminar(id: string, actor: ActorCambio) {
    const participante = await this.prisma.participante.findUnique({
      where: { id },
      select: { grupo: { select: { pedidoId: true } } },
    });
    if (!participante) throw new NotFoundException('Participante no encontrado.');
    await this.auditoria.transaccion(participante.grupo.pedidoId, actor, async (tx) => {
      await eliminarDatosPrendas(tx, { participanteId: id });
      await tx.participante.delete({ where: { id } });
    });
    return { id, eliminado: true };
  }
}
