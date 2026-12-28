import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPedido, EstadoProforma, ModalidadEntrega, Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { entregaDeDocumento } from '../comercial/documento-confirmacion.service';
import { confirmacionAfectadaPorEntrega } from '../comercial/reemision-confirmacion';
import { GuardarDatosEntregaDto, RegistrarEntregaAgenciaDto } from './dto/datos-entrega.dto';

const CAMPOS_OBLIGATORIOS_ENVIO = ['nombreCompleto', 'dni', 'celular', 'agencia'] as const;
const CAMPOS_ENVIO = [...CAMPOS_OBLIGATORIOS_ENVIO, 'correo', 'referencia'] as const;

@Injectable()
export class EntregaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async obtener(pedidoId: string) {
    const entrega = await this.prisma.datosEntrega.findUnique({ where: { pedidoId } });
    if (entrega) {
      const pedido = await this.prisma.pedido.findUnique({
        where: { id: pedidoId },
        select: { numeroGuia: true, claveEntregadaEn: true },
      });
      return { ...entrega, numeroGuia: pedido?.numeroGuia ?? null, claveEntregadaEn: pedido?.claveEntregadaEn ?? null };
    }
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    throw new NotFoundException('El pedido aún no tiene datos de entrega.');
  }

  async guardar(pedidoId: string, dto: GuardarDatosEntregaDto, actor: ActorCambio) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');

    const esEnvio = dto.modalidad !== ModalidadEntrega.RECOJO_EN_LOCAL;
    const valores = Object.fromEntries(CAMPOS_ENVIO.map((campo) => [campo, sanitizarTexto(dto[campo])?.trim() || null]));
    const faltantes = CAMPOS_OBLIGATORIOS_ENVIO.filter((campo) => !valores[campo]);
    const presentes = (['agencia', 'referencia'] as const).filter((campo) => valores[campo]);
    const departamento = sanitizarTexto(dto.departamento)?.trim() || null;
    const provincia = sanitizarTexto(dto.provincia)?.trim() || null;
    const agenciaDestino = sanitizarTexto(dto.agenciaDestino)?.trim() || null;
    const ciudad = sanitizarTexto(dto.ciudad)?.trim() || null;
    if (esEnvio && faltantes.length) {
      throw new BadRequestException(`El envío exige: ${faltantes.join(', ')}.`);
    }
    if (!esEnvio && (!valores.nombreCompleto || !/^[0-9]{8}$/.test(String(valores.dni ?? '')))) {
      throw new BadRequestException('El recojo exige el nombre y DNI de 8 dígitos de la persona autorizada.');
    }
    if (!esEnvio && valores.celular && !/^[0-9]+$/.test(String(valores.celular))) throw new BadRequestException('El celular solo debe contener dígitos.');
    if (!esEnvio && presentes.length) {
      throw new BadRequestException(`El recojo en local no admite datos de despacho: ${presentes.join(', ')}.`);
    }
    const distrito = sanitizarTexto(dto.distrito)?.trim() || null;
    if (esEnvio && (!departamento || !provincia || !distrito)) throw new BadRequestException('El envío exige departamento, provincia y distrito.');
    if (!esEnvio && (departamento || provincia || agenciaDestino || ciudad)) throw new BadRequestException('El recojo no admite ubicación ni agencia de envío.');
    if (!esEnvio && distrito) throw new BadRequestException('El recojo en local no admite distrito de envío.');
    const direccion = sanitizarTexto(dto.direccion)?.trim() || null;
    if (!esEnvio && direccion) {
      throw new BadRequestException('El recojo en local no admite dirección de envío.');
    }
    const codigoRecojo = sanitizarTexto(dto.codigoRecojo)?.trim() || null;

    await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      await this.exigirPedidoAbierto(tx, pedidoId);
      const confirmacionAfectada = await confirmacionAfectadaPorEntrega(
        tx,
        pedidoId,
        entregaDeDocumento({
          modalidad: dto.modalidad,
          nombreCompleto: valores.nombreCompleto,
          celular: valores.celular,
          direccion,
          provincia,
          distrito,
        }),
      );
      if (confirmacionAfectada) {
        if (!sanitizarTexto(dto.motivoCambio)?.trim()) {
          throw new BadRequestException('Indique el motivo del cambio: la confirmación firmada se reemplaza y hay que emitir otra.');
        }
        await tx.proforma.update({ where: { id: confirmacionAfectada }, data: { estado: EstadoProforma.REEMPLAZADA } });
      }
      const actual = await tx.datosEntrega.findUnique({ where: { pedidoId }, select: { id: true, modalidad: true, codigoRecojo: true, entregadoAgenciaEn: true } });
      if (actual?.entregadoAgenciaEn) {
        if (dto.correccionCoordinada !== true) throw new ConflictException('El paquete ya fue entregado a la agencia; los datos de entrega están bloqueados. Coordina cualquier corrección con Despacho y la agencia.');
        if (!sanitizarTexto(dto.motivoCambio)?.trim()) throw new BadRequestException('Indica el motivo de la corrección coordinada.');
        if (actual.modalidad !== dto.modalidad) throw new ConflictException('No se puede cambiar la modalidad después de entregar el paquete a la agencia.');
      }
      const comercial = await tx.bloquePedido.findUnique({ where: { pedidoId_tipo: { pedidoId, tipo: 'COMERCIAL' } }, select: { estado: true } });
      if (actual && comercial?.estado === 'CERRADO' && !sanitizarTexto(dto.motivoCambio)?.trim()) {
        throw new BadRequestException('Indique el motivo del cambio de entrega después del cierre comercial.');
      }
      if (!esEnvio && codigoRecojo && !(actual?.modalidad === ModalidadEntrega.RECOJO_EN_LOCAL && actual.codigoRecojo === codigoRecojo)) {
        throw new BadRequestException('El código de agencia solo se registra para envíos.');
      }
      if (actual) {
        await tx.datosEntrega.update({ where: { id: actual.id }, data: { modalidad: dto.modalidad, ...valores, departamento, provincia, agenciaDestino, ...(!esEnvio ? { ciudad: null } : dto.ciudad !== undefined ? { ciudad } : {}), distrito, direccion, codigoRecojo } });
      } else {
        await tx.datosEntrega.create({ data: { pedidoId, modalidad: dto.modalidad, ...valores, departamento, provincia, agenciaDestino, ...(!esEnvio ? { ciudad: null } : dto.ciudad !== undefined ? { ciudad } : {}), distrito, direccion, codigoRecojo } });
      }
    }, sanitizarTexto(dto.motivoCambio)?.trim() || null);
    return this.obtener(pedidoId);
  }

  private async exigirPedidoAbierto(tx: Prisma.TransactionClient, pedidoId: string) {
    const pedido = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true, claveEntregadaEn: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (pedido.estado === EstadoPedido.ENTREGADO || pedido.estado === EstadoPedido.CANCELADO) {
      throw new ConflictException(`Un pedido en estado ${pedido.estado} no admite cambios.`);
    }
    return pedido;
  }

  async registrarAgencia(pedidoId: string, dto: RegistrarEntregaAgenciaDto, actor: ActorCambio) {
    await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const pedido = await this.exigirPedidoAbierto(tx, pedidoId);
      if (pedido.estado !== EstadoPedido.LISTO_PARA_ENTREGA) throw new ConflictException('El pedido debe estar en entrega.');
      const entrega = await tx.datosEntrega.findUnique({ where: { pedidoId } });
      if (!entrega || entrega.modalidad === ModalidadEntrega.RECOJO_EN_LOCAL) throw new BadRequestException('Se requiere una modalidad de envío.');
      if (entrega.entregadoAgenciaEn) throw new ConflictException('El paquete ya fue entregado a la agencia.');
      const comercial = await tx.bloquePedido.findUnique({ where: { pedidoId_tipo: { pedidoId, tipo: 'COMERCIAL' } }, select: { estado: true } });
      if (comercial?.estado !== 'CERRADO') throw new ConflictException('Comercial debe estar cerrado antes de entregar el paquete a la agencia. Recepción debe revisar la confirmación y el pago.');

      if (dto.confirmadoAgencia !== true) throw new BadRequestException('Confirma que el paquete fue entregado a la agencia.');
      if (dto.costoEnvio == null || !Number.isFinite(dto.costoEnvio) || dto.costoEnvio < 0) throw new BadRequestException('Ingresa el costo de envío; utiliza 0 si no tiene costo.');
      if (dto.pagoEnvio !== 'DESTINATARIO' && dto.pagoEnvio !== 'SUBLITEX') throw new BadRequestException('Selecciona quién paga el envío.');
      await tx.datosEntrega.update({ where: { pedidoId }, data: {
        entregadoAgenciaEn: new Date(), entregadoAgenciaPorId: actor.usuarioId,
        costoEnvio: dto.costoEnvio ?? null, pagoEnvio: dto.pagoEnvio ?? null,
      } });
      if (dto.numeroGuia?.trim()) await tx.pedido.update({ where: { id: pedidoId }, data: { numeroGuia: sanitizarTexto(dto.numeroGuia)?.trim() } });
    });
    return this.obtener(pedidoId);
  }

  async actualizarAgencia(pedidoId: string, dto: RegistrarEntregaAgenciaDto, actor: ActorCambio) {
    await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const pedido = await this.exigirPedidoAbierto(tx, pedidoId);
      if (pedido.estado !== EstadoPedido.LISTO_PARA_ENTREGA) throw new ConflictException('El pedido debe estar en entrega.');
      const entrega = await tx.datosEntrega.findUnique({ where: { pedidoId } });
      if (!entrega || entrega.modalidad === ModalidadEntrega.RECOJO_EN_LOCAL || !entrega.entregadoAgenciaEn) throw new ConflictException('Registra primero la entrega a la agencia.');
      const costo = dto.costoEnvio ?? (entrega.costoEnvio == null ? null : Number(entrega.costoEnvio));
      const responsable = dto.pagoEnvio ?? entrega.pagoEnvio;
      if (costo == null || !Number.isFinite(costo) || costo < 0) throw new BadRequestException('Ingresa el costo de envío; utiliza 0 si no tiene costo.');
      if (responsable !== 'DESTINATARIO' && responsable !== 'SUBLITEX') throw new BadRequestException('Selecciona quién paga el envío.');
      await tx.datosEntrega.update({ where: { pedidoId }, data: {
        ...(dto.costoEnvio !== undefined ? { costoEnvio: dto.costoEnvio } : {}),
        ...(dto.pagoEnvio !== undefined ? { pagoEnvio: dto.pagoEnvio } : {}),
      } });
      if (dto.numeroGuia?.trim()) await tx.pedido.update({ where: { id: pedidoId }, data: { numeroGuia: sanitizarTexto(dto.numeroGuia)?.trim() } });
    });
    return this.obtener(pedidoId);
  }

  async registrarGuia(pedidoId: string, numeroGuia: string, actor: ActorCambio) {
    const guia = sanitizarTexto(numeroGuia)?.trim();
    if (!guia) throw new BadRequestException('Indique el número de guía.');
    try {
      await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        await this.exigirPedidoAbierto(tx, pedidoId);
        const entrega = await tx.datosEntrega.findUnique({ where: { pedidoId }, select: { modalidad: true } });
        if (!entrega) throw new BadRequestException('Registre primero los datos de entrega.');
        if (entrega.modalidad === ModalidadEntrega.RECOJO_EN_LOCAL) {
          throw new BadRequestException('El recojo en local no tiene guía de envío.');
        }
        await tx.pedido.update({ where: { id: pedidoId }, data: { numeroGuia: guia } });
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.obtener(pedidoId);
  }

  async entregarClave(pedidoId: string, actor: ActorCambio) {
    try {
      await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        const pedido = await this.exigirPedidoAbierto(tx, pedidoId);
        if (pedido.claveEntregadaEn) throw new ConflictException('La clave de recojo ya fue entregada.');
        const entrega = await tx.datosEntrega.findUnique({ where: { pedidoId }, select: { codigoRecojo: true } });
        if (!entrega?.codigoRecojo) throw new BadRequestException('El pedido no tiene código de recojo registrado.');
        const proforma = await tx.proforma.findFirst({
          where: { pedidoId, estado: EstadoProforma.FIRMADA },
          select: { subtotal: true },
        });
        if (!proforma) throw new ConflictException('La clave no se entrega sin una confirmación firmada.');
        const pagado = (await tx.pago.aggregate({ where: { pedidoId }, _sum: { monto: true } }))._sum.monto ?? new Prisma.Decimal(0);
        if (pagado.lt(proforma.subtotal)) {
          throw new ConflictException(`La clave no se entrega con saldo pendiente (${proforma.subtotal.sub(pagado).toFixed(2)}).`);
        }
        await tx.pedido.update({ where: { id: pedidoId }, data: { claveEntregadaEn: new Date() } });
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.obtener(pedidoId);
  }
}
