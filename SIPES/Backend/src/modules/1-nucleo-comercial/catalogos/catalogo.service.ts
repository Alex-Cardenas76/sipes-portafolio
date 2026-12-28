import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { CreateTipoProductoDto, UpdateTipoProductoDto } from './dto/tipo-producto.dto';
import { CreateTallaDto, UpdateTallaDto } from './dto/talla.dto';
import {
  CreateAtributoDto,
  CreateValorAtributoDto,
  UpdateAtributoDto,
  UpdateValorAtributoDto,
} from './dto/atributo.dto';
import { CreateUbicacionDto, UpdateUbicacionDto } from './dto/ubicacion.dto';

const CODIGO_SIN_COMPONENTES = 'MANGA_SOL';

@Injectable()
export class CatalogoService {
  constructor(private readonly prisma: PrismaService) {}

  private exigirAlMenosUnComponente(
    codigo: string,
    componentes: {
      cantidadCamisetas: number;
      cantidadShorts: number;
      cantidadParesMedias: number;
      cantidadFaldas: number;
    },
  ) {
    if (codigo.trim() === CODIGO_SIN_COMPONENTES) return;
    const total =
      componentes.cantidadCamisetas +
      componentes.cantidadShorts +
      componentes.cantidadParesMedias +
      componentes.cantidadFaldas;
    if (total <= 0) {
      throw new BadRequestException('Un tipo de producto necesita al menos un componente.');
    }
  }

  private exigir<T>(registro: T | null, mensaje: string): T {
    if (!registro) throw new NotFoundException(mensaje);
    return registro;
  }

  listTiposProducto(incluirInactivos = false) {
    return this.prisma.tipoProducto.findMany({
      where: incluirInactivos ? {} : { activo: true },
      orderBy: [{ orden: 'asc' }, { codigo: 'asc' }],
    });
  }

  async createTipoProducto(dto: CreateTipoProductoDto) {
    const componentes = {
      cantidadCamisetas: dto.cantidadCamisetas ?? 0,
      cantidadShorts: dto.cantidadShorts ?? 0,
      cantidadParesMedias: dto.cantidadParesMedias ?? 0,
      cantidadFaldas: dto.cantidadFaldas ?? 0,
    };
    this.exigirAlMenosUnComponente(dto.codigo, componentes);

    return this.prisma.tipoProducto.create({
      data: { codigo: dto.codigo.trim(), nombre: dto.nombre.trim(), orden: dto.orden ?? 0, ...componentes },
    });
  }

  async updateTipoProducto(id: string, dto: UpdateTipoProductoDto) {
    const actual = this.exigir(
      await this.prisma.tipoProducto.findUnique({ where: { id } }),
      'Tipo de producto no encontrado: ' + id,
    );

    this.exigirAlMenosUnComponente(actual.codigo, {
      cantidadCamisetas: dto.cantidadCamisetas ?? actual.cantidadCamisetas,
      cantidadShorts: dto.cantidadShorts ?? actual.cantidadShorts,
      cantidadParesMedias: dto.cantidadParesMedias ?? actual.cantidadParesMedias,
      cantidadFaldas: dto.cantidadFaldas ?? actual.cantidadFaldas,
    });

    return this.prisma.tipoProducto.update({
      where: { id },
      data: { ...dto, ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}) },
    });
  }

  listTallas(tipoProductoId?: string, incluirInactivos = false) {
    return this.prisma.tallaCatalogo.findMany({
      where: { ...(incluirInactivos ? {} : { activo: true }), ...(tipoProductoId ? { tipoProductoId } : {}) },
      orderBy: [{ tipoProductoId: 'asc' }, { orden: 'asc' }],
    });
  }

  async createTalla(dto: CreateTallaDto) {
    this.exigir(
      await this.prisma.tipoProducto.findUnique({ where: { id: dto.tipoProductoId }, select: { id: true } }),
      'Tipo de producto no encontrado: ' + dto.tipoProductoId,
    );
    return this.prisma.tallaCatalogo.create({
      data: {
        tipoProductoId: dto.tipoProductoId,
        codigo: dto.codigo.trim(),
        etiqueta: dto.etiqueta.trim(),
        orden: dto.orden ?? 0,
      },
    });
  }

  async updateTalla(id: string, dto: UpdateTallaDto) {
    this.exigir(await this.prisma.tallaCatalogo.findUnique({ where: { id }, select: { id: true } }), 'Talla no encontrada: ' + id);
    return this.prisma.tallaCatalogo.update({
      where: { id },
      data: { ...dto, ...(dto.etiqueta !== undefined ? { etiqueta: dto.etiqueta.trim() } : {}) },
    });
  }

  listAtributos(incluirInactivos = false) {
    const filtroActivo = incluirInactivos ? {} : { activo: true };
    return this.prisma.atributo.findMany({
      where: filtroActivo,
      include: { valores: { where: filtroActivo, orderBy: { orden: 'asc' } } },
      orderBy: { orden: 'asc' },
    });
  }

  createAtributo(dto: CreateAtributoDto) {
    return this.prisma.atributo.create({
      data: {
        codigo: dto.codigo.trim(),
        nombre: dto.nombre.trim(),
        obligatorio: dto.obligatorio ?? false,
        criticoProduccion: dto.criticoProduccion ?? false,
        orden: dto.orden ?? 0,
      },
    });
  }

  async updateAtributo(id: string, dto: UpdateAtributoDto) {
    this.exigir(await this.prisma.atributo.findUnique({ where: { id }, select: { id: true } }), 'Atributo no encontrado: ' + id);
    return this.prisma.atributo.update({
      where: { id },
      data: { ...dto, ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}) },
    });
  }

  async createValorAtributo(atributoId: string, dto: CreateValorAtributoDto) {
    this.exigir(
      await this.prisma.atributo.findUnique({ where: { id: atributoId }, select: { id: true } }),
      'Atributo no encontrado: ' + atributoId,
    );
    return this.prisma.valorAtributo.create({
      data: { atributoId, codigo: dto.codigo.trim(), etiqueta: dto.etiqueta.trim(), orden: dto.orden ?? 0 },
    });
  }

  async updateValorAtributo(id: string, dto: UpdateValorAtributoDto) {
    this.exigir(
      await this.prisma.valorAtributo.findUnique({ where: { id }, select: { id: true } }),
      'Valor de atributo no encontrado: ' + id,
    );
    return this.prisma.valorAtributo.update({
      where: { id },
      data: { ...dto, ...(dto.etiqueta !== undefined ? { etiqueta: dto.etiqueta.trim() } : {}) },
    });
  }

  listUbicaciones(incluirInactivos = false) {
    return this.prisma.ubicacionPersonalizacion.findMany({
      where: incluirInactivos ? {} : { activo: true },
      include: { productos: { select: { tipoProductoId: true } } },
      orderBy: { orden: 'asc' },
    });
  }

  createUbicacion(dto: CreateUbicacionDto) {
    return this.prisma.ubicacionPersonalizacion.create({
      data: { codigo: dto.codigo.trim(), nombre: dto.nombre.trim(), orden: dto.orden ?? 0 },
      include: { productos: { select: { tipoProductoId: true } } },
    });
  }

  async updateUbicacion(id: string, dto: UpdateUbicacionDto) {
    this.exigir(
      await this.prisma.ubicacionPersonalizacion.findUnique({ where: { id }, select: { id: true } }),
      'Ubicación no encontrada: ' + id,
    );
    return this.prisma.ubicacionPersonalizacion.update({
      where: { id },
      data: { ...dto, ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}) },
      include: { productos: { select: { tipoProductoId: true } } },
    });
  }

  async habilitarUbicacionParaProducto(ubicacionId: string, tipoProductoId: string) {
    this.exigir(
      await this.prisma.ubicacionPersonalizacion.findUnique({ where: { id: ubicacionId }, select: { id: true } }),
      'Ubicación no encontrada: ' + ubicacionId,
    );
    this.exigir(
      await this.prisma.tipoProducto.findUnique({ where: { id: tipoProductoId }, select: { id: true } }),
      'Tipo de producto no encontrado: ' + tipoProductoId,
    );
    const existente = await this.prisma.ubicacionTipoProducto.findUnique({
      where: { ubicacionId_tipoProductoId: { ubicacionId, tipoProductoId } },
    });
    return existente ?? this.prisma.ubicacionTipoProducto.create({ data: { ubicacionId, tipoProductoId } });
  }

  async retirarUbicacionDeProducto(ubicacionId: string, tipoProductoId: string) {
    this.exigir(
      await this.prisma.ubicacionTipoProducto.findUnique({
        where: { ubicacionId_tipoProductoId: { ubicacionId, tipoProductoId } },
      }),
      'La ubicación no está habilitada para ese tipo de producto.',
    );
    const enUso = await this.prisma.personalizacion.count({
      where: { ubicacionId, prenda: { tipoProductoId } },
    });
    if (enUso > 0) {
      throw new ConflictException(`No se puede retirar la compatibilidad: ${enUso} personalización(es) la usan.`);
    }
    await this.prisma.ubicacionTipoProducto.delete({
      where: { ubicacionId_tipoProductoId: { ubicacionId, tipoProductoId } },
    });
    return { ok: true, message: 'Compatibilidad retirada correctamente' };
  }
}
