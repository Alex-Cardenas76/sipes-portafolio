import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoCliente } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { CreateClienteContactoDto } from './dto/create-cliente-contacto.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { UpdateClienteContactoDto } from './dto/update-cliente-contacto.dto';
import {
  limpiarTexto,
  validarContacto,
  validarContactoPrincipalUnico,
  validarIdentidadCliente,
} from './cliente.reglas';

const INCLUDE_CONTACTOS = {
  contactos: { orderBy: [{ esPrincipal: 'desc' as const }, { creadoEn: 'asc' as const }] },
};

@Injectable()
export class ClienteService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizarContacto(contacto: CreateClienteContactoDto) {
    return {
      nombreCompleto: contacto.nombreCompleto.trim(),
      cargo: limpiarTexto(contacto.cargo),
      email: limpiarTexto(contacto.email),
      telefono: limpiarTexto(contacto.telefono),
      tipoDocumento: contacto.tipoDocumento,
      numeroDocumento: limpiarTexto(contacto.numeroDocumento),
      esPrincipal: contacto.esPrincipal === true,
      esRepresentanteLegal: contacto.esRepresentanteLegal === true,
      recibeComprobante: contacto.recibeComprobante === true,
    };
  }

  private resolverContactos(dto: CreateClienteDto) {
    const recibidos = dto.contactos ?? [];

    if (recibidos.length === 0 && dto.tipo === TipoCliente.PARTICULAR) {
      const generado = this.normalizarContacto({
        nombreCompleto: dto.nombreFacturacion,
        email: dto.email,
        telefono: dto.telefono,
        esPrincipal: true,
      });
      validarContacto(generado);
      return [generado];
    }

    const contactos = recibidos.map((contacto) => this.normalizarContacto(contacto));
    validarContactoPrincipalUnico(contactos);
    contactos.forEach(validarContacto);
    return contactos;
  }

  private async exigirDocumentoLibre(numeroDocumento: string, excluirClienteId?: string) {
    const existente = await this.prisma.cliente.findUnique({
      where: { numeroDocumento },
      select: { id: true },
    });
    if (existente && existente.id !== excluirClienteId) {
      throw new ConflictException(`Ya existe un cliente con el documento ${numeroDocumento}.`);
    }
  }

  private async exigirCliente(id: string) {
    const cliente = await this.prisma.cliente.findUnique({ where: { id }, select: { id: true } });
    if (!cliente) throw new NotFoundException('Cliente no encontrado: ' + id);
  }

  private async exigirContacto(clienteId: string, contactoId: string) {
    const contacto = await this.prisma.clienteContacto.findFirst({ where: { id: contactoId, clienteId } });
    if (!contacto) throw new NotFoundException('Contacto no encontrado para el cliente: ' + contactoId);
    return contacto;
  }

  async create(dto: CreateClienteDto) {
    validarIdentidadCliente(dto);
    const numeroDocumento = limpiarTexto(dto.numeroDocumento) ?? null;
    const contactos = this.resolverContactos(dto);
    if (numeroDocumento) await this.exigirDocumentoLibre(numeroDocumento);

    return this.prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.create({
        data: {
          tipo: dto.tipo,
          tipoDocumento: dto.tipoDocumento,
          numeroDocumento,
          nombreFacturacion: dto.nombreFacturacion.trim(),
          nombreComercial: limpiarTexto(dto.nombreComercial),
          direccion: limpiarTexto(dto.direccion),
          distrito: limpiarTexto(dto.distrito),
          provincia: limpiarTexto(dto.provincia),
          departamento: limpiarTexto(dto.departamento),
          observaciones: limpiarTexto(dto.observaciones),
        },
      });

      await tx.clienteContacto.createMany({
        data: contactos.map((contacto) => ({ ...contacto, clienteId: cliente.id })),
      });

      return tx.cliente.findUniqueOrThrow({ where: { id: cliente.id }, include: INCLUDE_CONTACTOS });
    });
  }

  async findAll(q?: string, incluirInactivos = false) {
    const where: Prisma.ClienteWhereInput = {
      ...(incluirInactivos ? {} : { activo: true }),
      ...(q
        ? {
            OR: [
              { nombreFacturacion: { contains: q, mode: 'insensitive' } },
              { nombreComercial: { contains: q, mode: 'insensitive' } },
              { numeroDocumento: { contains: q } },
            ],
          }
        : {}),
    };

    return this.prisma.cliente.findMany({
      where,
      include: INCLUDE_CONTACTOS,
      orderBy: { nombreFacturacion: 'asc' },
    });
  }

  async findOne(id: string) {
    const cliente = await this.prisma.cliente.findUnique({
      where: { id },
      include: {
        ...INCLUDE_CONTACTOS,
        pedidos: {
          select: { id: true, codigo: true, estado: true, fechaPedido: true, fechaCompromiso: true },
          orderBy: { fechaPedido: 'desc' },
        },
      },
    });
    if (!cliente) throw new NotFoundException('Cliente no encontrado: ' + id);
    return cliente;
  }

  async update(id: string, dto: UpdateClienteDto) {
    const actual = await this.prisma.cliente.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Cliente no encontrado: ' + id);

    const nombreComercial = dto.nombreComercial !== undefined ? limpiarTexto(dto.nombreComercial) : actual.nombreComercial;
    const identidad = {
      tipo: dto.tipo ?? actual.tipo,
      tipoDocumento: dto.tipoDocumento ?? actual.tipoDocumento,
      numeroDocumento: dto.numeroDocumento === undefined ? actual.numeroDocumento : limpiarTexto(dto.numeroDocumento) ?? null,
      nombreComercial,
    };
    validarIdentidadCliente(identidad);

    if (identidad.numeroDocumento && identidad.numeroDocumento !== actual.numeroDocumento) {
      await this.exigirDocumentoLibre(identidad.numeroDocumento, id);
    }

    if (dto.nombreFacturacion !== undefined && !dto.nombreFacturacion.trim()) {
      throw new BadRequestException('El nombre de facturación es obligatorio.');
    }

    await this.prisma.cliente.update({
      where: { id },
      data: {
        tipo: identidad.tipo,
        tipoDocumento: identidad.tipoDocumento,
        numeroDocumento: identidad.numeroDocumento,
        nombreComercial: nombreComercial ?? null,
        ...(dto.nombreFacturacion !== undefined ? { nombreFacturacion: dto.nombreFacturacion.trim() } : {}),
        ...(dto.direccion !== undefined ? { direccion: limpiarTexto(dto.direccion) ?? null } : {}),
        ...(dto.distrito !== undefined ? { distrito: limpiarTexto(dto.distrito) ?? null } : {}),
        ...(dto.provincia !== undefined ? { provincia: limpiarTexto(dto.provincia) ?? null } : {}),
        ...(dto.departamento !== undefined ? { departamento: limpiarTexto(dto.departamento) ?? null } : {}),
        ...(dto.observaciones !== undefined ? { observaciones: limpiarTexto(dto.observaciones) ?? null } : {}),
      },
    });

    return this.prisma.cliente.findUniqueOrThrow({ where: { id }, include: INCLUDE_CONTACTOS });
  }

  async desactivar(id: string) {
    return this.cambiarActivo(id, false);
  }

  async activar(id: string) {
    return this.cambiarActivo(id, true);
  }

  private async cambiarActivo(id: string, activo: boolean) {
    const actual = await this.prisma.cliente.findUnique({ where: { id }, select: { id: true } });
    if (!actual) throw new NotFoundException('Cliente no encontrado: ' + id);
    return this.prisma.cliente.update({ where: { id }, data: { activo }, include: INCLUDE_CONTACTOS });
  }

  async addContacto(clienteId: string, dto: CreateClienteContactoDto) {
    await this.exigirCliente(clienteId);
    const contacto = this.normalizarContacto(dto);
    validarContacto(contacto);

    return this.prisma.$transaction(async (tx) => {
      if (contacto.esPrincipal) {
        await tx.clienteContacto.updateMany({
          where: { clienteId, esPrincipal: true },
          data: { esPrincipal: false },
        });
      }
      return tx.clienteContacto.create({ data: { ...contacto, clienteId } });
    });
  }

  async updateContacto(clienteId: string, contactoId: string, dto: UpdateClienteContactoDto) {
    const actual = await this.exigirContacto(clienteId, contactoId);

    if (dto.esPrincipal === false && actual.esPrincipal) {
      throw new BadRequestException('Para cambiar el contacto principal, marque otro contacto como principal.');
    }

    const combinado = {
      nombreCompleto: dto.nombreCompleto?.trim() ?? actual.nombreCompleto,
      email: dto.email !== undefined ? limpiarTexto(dto.email) : actual.email,
      telefono: dto.telefono !== undefined ? limpiarTexto(dto.telefono) : actual.telefono,
      tipoDocumento: dto.tipoDocumento ?? actual.tipoDocumento,
      numeroDocumento: dto.numeroDocumento !== undefined ? limpiarTexto(dto.numeroDocumento) : actual.numeroDocumento,
    };
    validarContacto(combinado);

    const esRepresentanteLegal = dto.esRepresentanteLegal ?? actual.esRepresentanteLegal;
    const perderVerificacion = !esRepresentanteLegal && actual.representacionVerificadaEn !== null;
    const pasaAPrincipal = dto.esPrincipal === true && !actual.esPrincipal;

    return this.prisma.$transaction(async (tx) => {
      if (pasaAPrincipal) {
        await tx.clienteContacto.updateMany({
          where: { clienteId, esPrincipal: true },
          data: { esPrincipal: false },
        });
      }
      return tx.clienteContacto.update({
        where: { id: contactoId },
        data: {
          nombreCompleto: combinado.nombreCompleto,
          email: combinado.email ?? null,
          telefono: combinado.telefono ?? null,
          tipoDocumento: combinado.tipoDocumento ?? null,
          numeroDocumento: combinado.numeroDocumento ?? null,
          esRepresentanteLegal,
          ...(dto.cargo !== undefined ? { cargo: limpiarTexto(dto.cargo) ?? null } : {}),
          ...(dto.recibeComprobante !== undefined ? { recibeComprobante: dto.recibeComprobante } : {}),
          ...(pasaAPrincipal ? { esPrincipal: true } : {}),
          ...(perderVerificacion ? { representacionVerificadaEn: null, representacionVerificadaPorId: null } : {}),
        },
      });
    });
  }

  async verificarRepresentacion(clienteId: string, contactoId: string, actorId: string) {
    const contacto = await this.exigirContacto(clienteId, contactoId);
    if (!contacto.esRepresentanteLegal) {
      throw new BadRequestException('Solo se puede verificar la representación de un contacto declarado representante legal.');
    }
    return this.prisma.clienteContacto.update({
      where: { id: contactoId },
      data: { representacionVerificadaEn: new Date(), representacionVerificadaPorId: actorId },
    });
  }
}
