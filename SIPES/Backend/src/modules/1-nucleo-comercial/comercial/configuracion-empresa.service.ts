import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { GuardarConfiguracionEmpresaDto } from './dto/configuracion-empresa.dto';

const ID_UNICO = 'unica';

@Injectable()
export class ConfiguracionEmpresaService {
  constructor(private readonly prisma: PrismaService) {}

  obtener(tx: Prisma.TransactionClient | PrismaService = this.prisma) {
    return tx.configuracionEmpresa.findUnique({ where: { id: ID_UNICO } });
  }

  guardar(dto: GuardarConfiguracionEmpresaDto, usuarioId: string) {
    const texto = (valor: string) => sanitizarTexto(valor).trim();
    const datos = {
      razonSocial: texto(dto.razonSocial),
      numeroCuenta: texto(dto.numeroCuenta),
      cci: texto(dto.cci),
      telefono: texto(dto.telefono),
      instagram: texto(dto.instagram),
      servicioPorDefecto: texto(dto.servicioPorDefecto),
      tiempoEntrega: texto(dto.tiempoEntrega),
      inicioProyecto: texto(dto.inicioProyecto),
      igvPorcentaje: new Prisma.Decimal(dto.igvPorcentaje ?? 18),
      igvIncluido: dto.igvIncluido ?? false,
      actualizadoPorId: usuarioId,
      actualizadoEn: new Date(),
    };
    return this.prisma.configuracionEmpresa.upsert({ where: { id: ID_UNICO }, create: { id: ID_UNICO, ...datos }, update: datos });
  }
}
