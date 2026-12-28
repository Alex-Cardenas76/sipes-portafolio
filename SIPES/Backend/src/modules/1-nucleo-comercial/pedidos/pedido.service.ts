import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoBloque, EstadoPedido, EstadoProforma, Prisma, RolUsuario, TipoBloque, TipoDocumentoComercial, TipoNotificacion } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { CODIGO_ATRIBUTO_TELA } from '../../../core/utils/reglas-comerciales';
import { ejecutarConReintento, traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { UpdatePedidoDto } from './dto/update-pedido.dto';
import { esRetrocesoPorReapertura, esTerminal, puedeCancelarse, transicionValida } from './estado-pedido.transitions';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';
import { esViolacionUnica } from '../../../core/utils/errores-prisma';

export interface ActorPedido {
  id: string;
  rol: RolUsuario;
}

const INTENTOS_CODIGO = 3;

const INCLUDE_RESUMEN = {
  cliente: { select: { id: true, tipo: true, nombreFacturacion: true, numeroDocumento: true } },
  contactoCliente: { select: { id: true, nombreCompleto: true, telefono: true, email: true } },
  responsableInterno: { select: { id: true, nombre: true, email: true, rol: true } },
  disenador: { select: { id: true, nombre: true } },
  coDisenador: { select: { id: true, nombre: true } },
  telaValor: { select: { id: true, codigo: true, etiqueta: true } },
} satisfies Prisma.PedidoInclude;

@Injectable()
export class PedidoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificaciones: NotificacionesService,
  ) {}

  private async generarCodigo(): Promise<string> {
    const ultimo = await this.prisma.pedido.findFirst({
      orderBy: { codigo: 'desc' },
      select: { codigo: true },
    });
    const coincidencia = ultimo ? /^SUB-(\d+)$/.exec(ultimo.codigo) : null;
    const siguiente = (coincidencia ? parseInt(coincidencia[1], 10) : 0) + 1;
    return 'SUB-' + String(siguiente).padStart(6, '0');
  }

  private normalizarFechaCompromiso(fecha: string): Date {
    const soloFecha = /^\d{4}-\d{2}-\d{2}$/;
    return soloFecha.test(fecha.trim()) ? new Date(`${fecha.trim()}T23:59:59.999-05:00`) : new Date(fecha);
  }

  private normalizarFechaPedido(fecha: string): Date {
    const soloFecha = /^\d{4}-\d{2}-\d{2}$/;
    const normalizada = soloFecha.test(fecha.trim()) ? new Date(`${fecha.trim()}T00:00:00.000-05:00`) : new Date(fecha);
    if (normalizada.getTime() > Date.now()) {
      throw new BadRequestException('La fecha del pedido no puede ser futura.');
    }
    return normalizada;
  }

  private async exigirDisenador(usuarioId: string, etiqueta: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { rol: true, activo: true } });
    if (!usuario || !usuario.activo || usuario.rol !== RolUsuario.DISENO) {
      throw new BadRequestException(`${etiqueta} debe ser un usuario DISENO activo.`);
    }
  }

  private exigirParDisenadores(disenadorId: string | null | undefined, coDisenadorId: string | null | undefined) {
    if (coDisenadorId && !disenadorId) {
      throw new BadRequestException('Indique el diseñador principal antes del diseñador de apoyo.');
    }
    if (coDisenadorId && coDisenadorId === disenadorId) {
      throw new BadRequestException('El diseñador de apoyo debe ser distinto del principal.');
    }
  }

  private async exigirCodigoLegadoLibre(codigoLegado: string, pedidoId?: string) {
    const existente = await this.prisma.pedido.findUnique({ where: { codigoLegado }, select: { id: true } });
    if (existente && existente.id !== pedidoId) {
      throw new ConflictException(`El código legado ${codigoLegado} ya pertenece a otro pedido.`);
    }
  }

  private textoOpcional(valor: string | undefined): string | null {
    return sanitizarTexto(valor)?.trim() || null;
  }

  private async exigirContactoDelCliente(clienteId: string, contactoClienteId: string) {
    const contacto = await this.prisma.clienteContacto.findFirst({
      where: { id: contactoClienteId, clienteId },
      select: { id: true },
    });
    if (!contacto) {
      throw new BadRequestException('El contacto no pertenece al cliente del pedido.');
    }
  }

  private async exigirResponsable(responsableInternoId: string) {
    const responsable = await this.prisma.usuario.findUnique({
      where: { id: responsableInternoId },
      select: { rol: true, activo: true },
    });
    if (!responsable || !responsable.activo || responsable.rol !== RolUsuario.RECEPCIONISTA) {
      throw new BadRequestException('El responsable del pedido debe ser un usuario RECEPCIONISTA activo.');
    }
  }

  private async exigirTela(telaValorId: string) {
    const valor = await this.prisma.valorAtributo.findUnique({
      where: { id: telaValorId },
      select: { activo: true, atributo: { select: { codigo: true } } },
    });
    if (!valor || valor.atributo.codigo !== CODIGO_ATRIBUTO_TELA) throw new BadRequestException('La tela indicada no existe en el catálogo.');
    if (!valor.activo) throw new BadRequestException('La tela indicada está inactiva.');
  }

  private async exigirListaAbierta(pedidoId: string) {
    const lista = await this.prisma.bloquePedido.findUnique({
      where: { pedidoId_tipo: { pedidoId, tipo: TipoBloque.LISTA } },
      select: { estado: true },
    });
    if (lista?.estado === EstadoBloque.CERRADO) {
      throw new ConflictException('La Lista está cerrada; reábrala para cambiar la tela del pedido.');
    }
  }

  private async exigirSinConfirmacionFirmada(pedidoId: string) {
    const firmada = await this.prisma.proforma.findFirst({
      where: { pedidoId, tipo: TipoDocumentoComercial.CONFIRMACION, estado: EstadoProforma.FIRMADA },
      select: { id: true },
    });
    if (firmada) throw new ConflictException('La confirmación del pedido ya está firmada; las indicaciones del cliente no se pueden cambiar.');
  }

  private async exigirPedido(id: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado: ' + id);
    return pedido;
  }

  async create(dto: CreatePedidoDto, actor: ActorPedido) {
    const cliente = await this.prisma.cliente.findUnique({
      where: { id: dto.clienteId },
      select: { id: true, activo: true },
    });
    if (!cliente) throw new NotFoundException('Cliente no encontrado: ' + dto.clienteId);
    if (!cliente.activo) throw new BadRequestException('El cliente está inactivo.');

    if (dto.contactoClienteId) {
      await this.exigirContactoDelCliente(dto.clienteId, dto.contactoClienteId);
    }

    const responsableInternoId =
      dto.responsableInternoId ?? (actor.rol === RolUsuario.RECEPCIONISTA ? actor.id : undefined);
    if (!responsableInternoId) {
      throw new BadRequestException('Indique el responsable interno del pedido.');
    }
    await this.exigirResponsable(responsableInternoId);

    if (dto.fechaPedido && actor.rol !== RolUsuario.ADMINISTRADOR) {
      throw new ForbiddenException('Solo un administrador puede registrar un pedido con fecha de ingreso propia.');
    }
    const fechaPedido = dto.fechaPedido ? this.normalizarFechaPedido(dto.fechaPedido) : undefined;

    const fechaCompromiso = dto.fechaCompromiso ? this.normalizarFechaCompromiso(dto.fechaCompromiso) : null;
    if (fechaCompromiso && fechaCompromiso <= (fechaPedido ?? new Date())) {
      throw new BadRequestException('La fecha de compromiso debe ser posterior a la fecha del pedido (R-A10).');
    }

    this.exigirParDisenadores(dto.disenadorId, dto.coDisenadorId);
    if (dto.disenadorId) await this.exigirDisenador(dto.disenadorId, 'El diseñador');
    if (dto.coDisenadorId) await this.exigirDisenador(dto.coDisenadorId, 'El diseñador de apoyo');
    const codigoLegado = this.textoOpcional(dto.codigoLegado);
    if (codigoLegado) await this.exigirCodigoLegadoLibre(codigoLegado);
    if (dto.telaValorId) await this.exigirTela(dto.telaValorId);

    for (let intento = 1; intento <= INTENTOS_CODIGO; intento++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const creado = await tx.pedido.create({
            data: {
              codigo: await this.generarCodigo(),
              clienteId: dto.clienteId,
              contactoClienteId: dto.contactoClienteId ?? null,
              responsableInternoId,
              creadoPorId: actor.id,
              ...(fechaPedido ? { fechaPedido } : {}),
              fechaCompromiso,
              observaciones: sanitizarTexto(dto.observaciones) ?? null,
              codigoLegado,
              nombreProyecto: this.textoOpcional(dto.nombreProyecto),
              deporte: this.textoOpcional(dto.deporte),
              vendedorExterno: this.textoOpcional(dto.vendedorExterno),
              disenadorId: dto.disenadorId ?? null,
              coDisenadorId: dto.coDisenadorId ?? null,
              telaValorId: dto.telaValorId ?? null,
              indicacionesCliente: sanitizarTexto(dto.indicacionesCliente)?.trim() || null,
              estado: EstadoPedido.BORRADOR,
            },
            include: INCLUDE_RESUMEN,
          });
          await this.auditoria.registrarCreacion(tx, { pedidoId: creado.id, actor: { usuarioId: actor.id } }, 'Pedido', creado);
          return creado;
        });
      } catch (error: unknown) {
        const esCodigoRepetido = esViolacionUnica(error, 'codigo');
        if (!esCodigoRepetido || intento === INTENTOS_CODIGO) {
          if (esCodigoRepetido) throw new ConflictException('No se pudo generar un código único para el pedido.');
          throw error;
        }
      }
    }
    throw new ConflictException('No se pudo generar un código único para el pedido.');
  }

  findAll(filtro: { estado?: EstadoPedido; clienteId?: string; q?: string; deporte?: string; disenadorId?: string } = {}) {
    const condiciones: Prisma.PedidoWhereInput[] = [];
    if (filtro.disenadorId) {
      condiciones.push({ OR: [{ disenadorId: filtro.disenadorId }, { coDisenadorId: filtro.disenadorId }] });
    }
    if (filtro.q) {
      condiciones.push({
        OR: [
          { codigo: { contains: filtro.q, mode: 'insensitive' } },
          { codigoLegado: { contains: filtro.q, mode: 'insensitive' } },
          { nombreProyecto: { contains: filtro.q, mode: 'insensitive' } },
          { cliente: { nombreFacturacion: { contains: filtro.q, mode: 'insensitive' } } },
        ],
      });
    }
    const where: Prisma.PedidoWhereInput = {
      ...(filtro.estado ? { estado: filtro.estado } : {}),
      ...(filtro.clienteId ? { clienteId: filtro.clienteId } : {}),
      ...(filtro.deporte ? { deporte: { equals: filtro.deporte, mode: 'insensitive' } } : {}),
      ...(condiciones.length ? { AND: condiciones } : {}),
    };
    return this.prisma.pedido.findMany({
      where,
      include: INCLUDE_RESUMEN,
      orderBy: { fechaPedido: 'desc' },
    });
  }

  async findOne(id: string) {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id },
      include: {
        ...INCLUDE_RESUMEN,
        creadoPor: { select: { id: true, nombre: true } },
        bloques: { select: { id: true, tipo: true, estado: true, cerradoEn: true, canalCierre: true } },
      },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado: ' + id);
    return pedido;
  }

  async update(id: string, dto: UpdatePedidoDto, actor: ActorPedido) {
    const pedido = await this.exigirPedido(id);
    if (esTerminal(pedido.estado)) {
      throw new ConflictException(`Un pedido en estado ${pedido.estado} no admite cambios.`);
    }

    if (dto.contactoClienteId) {
      await this.exigirContactoDelCliente(pedido.clienteId, dto.contactoClienteId);
    }
    if (dto.responsableInternoId) {
      await this.exigirResponsable(dto.responsableInternoId);
    }

    const fechaCompromiso = dto.fechaCompromiso ? this.normalizarFechaCompromiso(dto.fechaCompromiso) : undefined;
    if (fechaCompromiso && fechaCompromiso <= pedido.fechaPedido) {
      throw new BadRequestException('La fecha de compromiso debe ser posterior a la fecha del pedido (R-A10).');
    }

    const disenadorId = dto.disenadorId !== undefined ? dto.disenadorId : pedido.disenadorId;
    const coDisenadorId = dto.coDisenadorId !== undefined ? dto.coDisenadorId : pedido.coDisenadorId;
    this.exigirParDisenadores(disenadorId, coDisenadorId);
    if (dto.disenadorId) await this.exigirDisenador(dto.disenadorId, 'El diseñador');
    if (dto.coDisenadorId) await this.exigirDisenador(dto.coDisenadorId, 'El diseñador de apoyo');
    const codigoLegado = dto.codigoLegado !== undefined ? this.textoOpcional(dto.codigoLegado) : undefined;
    if (codigoLegado) await this.exigirCodigoLegadoLibre(codigoLegado, id);
    if (dto.telaValorId !== undefined) await this.exigirListaAbierta(id);
    if (dto.telaValorId) await this.exigirTela(dto.telaValorId);
    if (dto.indicacionesCliente !== undefined) await this.exigirSinConfirmacionFirmada(id);

    await this.auditoria.transaccion(id, { usuarioId: actor.id }, (tx) =>
      tx.pedido.update({
        where: { id },
        data: {
          ...(dto.contactoClienteId ? { contactoClienteId: dto.contactoClienteId } : {}),
          ...(dto.responsableInternoId ? { responsableInternoId: dto.responsableInternoId } : {}),
          ...(fechaCompromiso ? { fechaCompromiso } : {}),
          ...(dto.observaciones !== undefined ? { observaciones: sanitizarTexto(dto.observaciones) ?? null } : {}),
          ...(codigoLegado !== undefined ? { codigoLegado } : {}),
          ...(dto.nombreProyecto !== undefined ? { nombreProyecto: this.textoOpcional(dto.nombreProyecto) } : {}),
          ...(dto.deporte !== undefined ? { deporte: this.textoOpcional(dto.deporte) } : {}),
          ...(dto.vendedorExterno !== undefined ? { vendedorExterno: this.textoOpcional(dto.vendedorExterno) } : {}),
          ...(dto.disenadorId !== undefined ? { disenadorId: dto.disenadorId } : {}),
          ...(dto.coDisenadorId !== undefined ? { coDisenadorId: dto.coDisenadorId } : {}),
          ...(dto.telaValorId !== undefined ? { telaValorId: dto.telaValorId } : {}),
          ...(dto.indicacionesCliente !== undefined ? { indicacionesCliente: sanitizarTexto(dto.indicacionesCliente)?.trim() || null } : {}),
        },
      }),
    );
    return this.findOne(id);
  }

  async cambiarEstado(id: string, destino: EstadoPedido, actor: ActorPedido) {
    if (destino === EstadoPedido.CANCELADO) {
      throw new BadRequestException('Para cancelar un pedido use la operación de cancelación con motivo.');
    }
    if (destino === EstadoPedido.ENTREGADO) {
      throw new BadRequestException('La entrega se registra con la operación de entrega.');
    }

    const pedido = await this.exigirPedido(id);
    if (esRetrocesoPorReapertura(pedido.estado, destino)) {
      throw new BadRequestException('El retroceso se realiza reabriendo el bloque correspondiente.');
    }
    if (!transicionValida(pedido.estado, destino)) {
      throw new BadRequestException(`Transición de pedido no permitida: ${pedido.estado} -> ${destino}.`);
    }

    await this.avanzarEstado(id, destino, actor);
    return this.findOne(id);
  }

  async cancelar(id: string, motivo: string, actor: ActorPedido) {
    const pedido = await this.exigirPedido(id);
    if (!puedeCancelarse(pedido.estado)) {
      throw new ConflictException(`El pedido ya no puede cancelarse desde ${pedido.estado}.`);
    }

    try {
      await ejecutarConReintento(
        () => this.prisma.$executeRaw`SELECT sipes_cancelar_pedido(${id}, ${actor.id}, ${motivo})`,
      );
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    await this.notificaciones.notificar(this.prisma, {
      pedidoId: id,
      tipo: TipoNotificacion.PEDIDO_CANCELADO,
      mensaje: `Se canceló el pedido ${pedido.codigo}: ${motivo}`,
      entidad: 'Pedido',
      entidadId: id,
      autorId: actor.id,
    });
    return this.findOne(id);
  }

  async marcarEntregado(id: string, actor: ActorPedido, dniVerificado?: string) {
    const pedido = await this.exigirPedido(id);
    if (pedido.estado !== EstadoPedido.LISTO_PARA_ENTREGA) {
      throw new BadRequestException(`Solo un pedido LISTO_PARA_ENTREGA puede entregarse; el actual es ${pedido.estado}.`);
    }

    try {
      await this.auditoria.transaccion(id, { usuarioId: actor.id }, async (tx) => {
        const entrega = await tx.datosEntrega.findUnique({ where: { pedidoId: id }, select: { modalidad: true, nombreCompleto: true, dni: true, entregadoAgenciaEn: true } });
        if (!entrega) throw new ConflictException('Registre los datos de entrega antes de confirmar.');
        const esRecepcion = actor.rol === RolUsuario.RECEPCIONISTA || actor.rol === RolUsuario.ADMINISTRADOR;
        if (entrega.modalidad === 'RECOJO_EN_LOCAL' && actor.rol !== RolUsuario.DESPACHO && !esRecepcion) throw new ForbiddenException('Solo Despacho, Recepción o Administración confirman el recojo.');
        if (entrega.modalidad !== 'RECOJO_EN_LOCAL' && (!esRecepcion || !entrega.entregadoAgenciaEn)) throw new ForbiddenException('Recepción confirma el envío después de su entrega a la agencia.');
        if (entrega.modalidad === 'RECOJO_EN_LOCAL' && (!entrega.nombreCompleto || !entrega.dni || dniVerificado !== entrega.dni)) {
          throw new ConflictException('El DNI verificado no coincide con la persona autorizada vigente. Revisa los datos de recojo.');
        }
        const tieneRegalos = (await tx.regaloAcordado.count({ where: { pedidoId: id } })) > 0;
        if (tieneRegalos && !(await tx.entregaRegalo.findUnique({ where: { pedidoId: id }, select: { id: true } }))) {
          throw new ConflictException('Registre la entrega del regalo antes de marcar el pedido como entregado.');
        }
        await this.avanzarEnTransaccion(tx, id, EstadoPedido.ENTREGADO, actor);
        if (entrega.modalidad === 'RECOJO_EN_LOCAL') {
          await this.notificaciones.notificar(tx, { pedidoId: id, tipo: TipoNotificacion.RECOJO_ENTREGADO, mensaje: `El pedido ${pedido.codigo} fue entregado en el local.`, entidad: 'Pedido', entidadId: id, autorId: actor.id });
        }
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.findOne(id);
  }

  async avanzarEnTransaccion(tx: Prisma.TransactionClient, id: string, destino: EstadoPedido, actor: ActorPedido) {
    const anterior = await tx.pedido.findUnique({ where: { id }, select: { estado: true } });
    await tx.$executeRaw`SELECT sipes_avanzar_estado_pedido(${id}, ${destino}::"EstadoPedido", ${actor.id})`;
    await this.auditoria.registrarCampo(
      tx,
      { pedidoId: id, actor: { usuarioId: actor.id } },
      'Pedido',
      id,
      'estado',
      anterior?.estado ?? null,
      destino,
    );
    if (destino === EstadoPedido.EN_DISENO && anterior?.estado === EstadoPedido.EN_REVISION) {
      const pedido = await tx.pedido.findUnique({ where: { id }, select: { codigo: true } });
      if (!pedido) throw new NotFoundException('Pedido no encontrado.');
      await this.notificaciones.notificar(tx, {
        pedidoId: id,
        tipo: TipoNotificacion.PREPARACION_LISTA_DISENO,
        mensaje: `El pedido ${pedido.codigo} está listo para preparar.`,
        entidad: 'Pedido',
        entidadId: id,
        autorId: actor.id,
      });
    }
  }

  private async avanzarEstado(id: string, destino: EstadoPedido, actor: ActorPedido) {
    try {
      await this.auditoria.transaccion(id, { usuarioId: actor.id }, (tx) => this.avanzarEnTransaccion(tx, id, destino, actor));
    } catch (error) {
      traducirErrorDeRegla(error);
    }
  }
}
