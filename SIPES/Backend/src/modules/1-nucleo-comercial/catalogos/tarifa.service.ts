import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoTarifa } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { CreateTarifaDto, UpdateTarifaDto } from './dto/tarifa.dto';

@Injectable()
export class TarifaService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTarifaDto) {
    const vigenteDesde = dto.vigenteDesde ? new Date(dto.vigenteDesde) : new Date();
    const concepto = dto.concepto.trim();

    return this.prisma.$transaction(async (tx) => {
      const vigente = await tx.tarifa.findFirst({
        where: { tipo: dto.tipo, concepto, activo: true, vigenteHasta: null },
      });

      if (vigente) {
        if (vigente.vigenteDesde >= vigenteDesde) {
          throw new BadRequestException('La nueva tarifa debe iniciar después de la tarifa vigente.');
        }
        await tx.tarifa.update({ where: { id: vigente.id }, data: { vigenteHasta: vigenteDesde } });
      }

      return tx.tarifa.create({
        data: { tipo: dto.tipo, concepto, valor: dto.valor, base: dto.base, vigenteDesde, nota: dto.nota?.trim() || null },
      });
    });
  }

  findAll(tipo?: TipoTarifa) {
    return this.prisma.tarifa.findMany({
      where: tipo ? { tipo } : {},
      orderBy: [{ tipo: 'asc' }, { concepto: 'asc' }, { vigenteDesde: 'desc' }],
    });
  }

  findVigentes(tipo?: TipoTarifa, fecha: Date = new Date()) {
    const where: Prisma.TarifaWhereInput = {
      activo: true,
      vigenteDesde: { lte: fecha },
      OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: fecha } }],
      ...(tipo ? { tipo } : {}),
    };
    return this.prisma.tarifa.findMany({ where, orderBy: [{ tipo: 'asc' }, { concepto: 'asc' }] });
  }

  async findOne(id: string) {
    const tarifa = await this.prisma.tarifa.findUnique({ where: { id } });
    if (!tarifa) throw new NotFoundException('Tarifa no encontrada: ' + id);
    return tarifa;
  }

  async update(id: string, dto: UpdateTarifaDto) {
    const actual = await this.findOne(id);

    const vigenteHasta = dto.vigenteHasta ? new Date(dto.vigenteHasta) : undefined;
    if (vigenteHasta && vigenteHasta <= actual.vigenteDesde) {
      throw new BadRequestException('vigenteHasta debe ser posterior a vigenteDesde.');
    }

    return this.prisma.tarifa.update({
      where: { id },
      data: {
        ...(vigenteHasta ? { vigenteHasta } : {}),
        ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
        ...(dto.nota !== undefined ? { nota: dto.nota.trim() || null } : {}),
      },
    });
  }
}
