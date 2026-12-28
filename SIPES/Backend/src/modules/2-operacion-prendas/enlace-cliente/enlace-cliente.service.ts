import { BadRequestException, GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { Genero, Prisma, TipoPrenda } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { CreateParticipanteDto } from '../participantes/dto/create-participante.dto';
import { UpdateParticipanteDto } from '../participantes/dto/update-participante.dto';
import { idsProductoDelGrupo, productoDelGrupo } from '../producto-del-grupo';
import { CreatePrendaDto } from '../prendas/dto/create-prenda.dto';
import { UpdatePrendaDto } from '../prendas/dto/update-prenda.dto';
import { CreateExcepcionDto } from '../excepciones/dto/create-excepcion.dto';
import { ActualizarExcepcionDto } from '../excepciones/dto/actualizar-excepcion.dto';
import { CreatePersonalizacionDto } from '../personalizaciones/dto/create-personalizacion.dto';
import { ActualizarPersonalizacionDto } from '../personalizaciones/dto/actualizar-personalizacion.dto';
import { MockupStorageService } from '../../3-diseno/diseno/mockup-storage.service';
import { BloqueService } from '../../1-nucleo-comercial/bloques/bloque.service';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { transaccionConPedidoBloqueado } from '../../../core/utils/transaccion-pedido';
import { validarCorteIndividual } from "../prendas/corte-individual";
import { valorBaseExcepcion } from '../excepciones/valor-base-excepcion';

const SIETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;
const ESTADOS_SIN_EDICION = ['EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO'];

@Injectable()
export class EnlaceClienteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mockups: MockupStorageService,
    private readonly bloques: BloqueService,
    private readonly auditoria: AuditoriaService,
    private readonly config: ConfigService,
  ) {}

  private hash(token: string) {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }

  private crearToken() {
    return randomBytes(32).toString('base64url');
  }

  async crearORenovar(pedidoId: string, creadoPorId: string) {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id: pedidoId },
      select: { id: true, codigo: true, estado: true },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (ESTADOS_SIN_EDICION.includes(pedido.estado)) throw new GoneException('El pedido ya no admite enlace de Lista.');

    const token = this.crearToken();
    const tokenHash = this.hash(token);
    const ahora = new Date();
    const expiraEn = new Date(ahora.getTime() + SIETE_DIAS_MS);

    const enlace = await this.auditoria.transaccion(pedidoId, { usuarioId: creadoPorId }, async (tx) => {
      const vigente = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
      if (!vigente || ESTADOS_SIN_EDICION.includes(vigente.estado)) throw new GoneException('El pedido ya no admite enlace de Lista.');
      const bloque = await tx.bloquePedido.findUnique({
        where: { pedidoId_tipo: { pedidoId, tipo: 'LISTA' } },
        select: { estado: true },
      });
      if (bloque?.estado === 'CERRADO') throw new BadRequestException('La Lista está cerrada.');
      const anterior = await tx.enlaceClientePedido.findFirst({
        where: { pedidoId, revocadoEn: null },
        orderBy: { creadoEn: 'desc' },
        select: { id: true },
      });

      if (anterior) {
        await tx.enlaceClientePedido.update({
          where: { id: anterior.id },
          data: { revocadoEn: ahora },
        });
      }

      return tx.enlaceClientePedido.create({
        data: {
          pedidoId,
          tokenHash,
          creadoEn: ahora,
          expiraEn,
          creadoPorId,
          renovadoDesdeId: anterior?.id,
        },
        select: { id: true, pedidoId: true, creadoEn: true, expiraEn: true },
      });
    });

    const baseUrl = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000')
      .replace(/\/+$/, '');
    return { ...enlace, token, url: `${baseUrl}/lista/${token}` };
  }

  async revocar(pedidoId: string, actor: ActorCambio) {
    const resultado = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const activos = await tx.enlaceClientePedido.findMany({
        where: { pedidoId, revocadoEn: null },
        select: { id: true },
      });
      const ahora = new Date();
      const revocados = await tx.enlaceClientePedido.updateMany({
        where: { pedidoId, revocadoEn: null },
        data: { revocadoEn: ahora },
      });
      for (const enlace of activos) {
        await this.auditoria.registrarCampo(tx, { pedidoId, actor }, 'EnlaceClientePedido', enlace.id, 'revocadoEn', null, ahora.toISOString());
      }
      return revocados;
    });
    return { pedidoId, revocados: resultado.count };
  }

  async validarToken(token: string, registrarAcceso = false) {
    const enlace = await this.prisma.enlaceClientePedido.findUnique({
      where: { tokenHash: this.hash(token) },
      include: { pedido: { select: { id: true, codigo: true, estado: true } } },
    });

    if (!enlace) throw new NotFoundException('Enlace no encontrado.');
    if (enlace.revocadoEn || enlace.expiraEn <= new Date()) {
      throw new GoneException('El enlace fue revocado o ya venció.');
    }
    if (ESTADOS_SIN_EDICION.includes(enlace.pedido.estado)) throw new GoneException('El pedido ya no admite el enlace.');

    if (registrarAcceso) {
      await this.prisma.enlaceClientePedido.update({
        where: { id: enlace.id },
        data: { ultimoAccesoEn: new Date() },
      });
    }
    return enlace;
  }

  async obtenerLista(token: string) {
    const enlace = await this.validarToken(token, true);
    const grupos = await this.prisma.grupo.findMany({
      where: { pedidoId: enlace.pedidoId },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      include: {
        tipoProducto: true,
        participantes: {
          orderBy: { creadoEn: 'asc' },
          include: {
            prendas: {
              orderBy: { creadoEn: 'asc' },
              include: {
                talla: true,
                tallaShort: true,
                diseno: { select: { id: true, nombre: true, tipoJugador: true, versionAprobada: { select: { id: true } } } },
                excepciones: { include: { atributo: true, valor: true } },
                personalizaciones: { include: { ubicacion: true } },
              },
            },
          },
        },
      },
    });

    const idsMixtos = [...new Set(grupos.flatMap((grupo) => grupo.productosPermitidosIds ?? []))];
    const [disenos, productos] = await Promise.all([
      this.listarDisenosPedido(enlace.pedidoId),
      idsMixtos.length ? this.prisma.tipoProducto.findMany({
        where: { id: { in: idsMixtos }, activo: true },
        select: { id: true, codigo: true, nombre: true, cantidadShorts: true },
      }) : [],
    ]);

    return {
      enlace: { id: enlace.id, expiraEn: enlace.expiraEn },
      pedido: enlace.pedido,
      grupos: grupos.map((grupo) => ({
        ...grupo,
        productosPermitidos: productos.filter(({ id }) => grupo.productosPermitidosIds?.includes(id)),
      })),
      disenos,
    };
  }

  private listarDisenosPedido(pedidoId: string) {
    return this.prisma.diseno.findMany({
      where: { pedidoId, activo: true },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        nombre: true,
        tipoJugador: true,
        versionAprobadaId: true,
        productosPermitidos: { select: { tipoProductoId: true } },
        configuracion: {
          select: {
            valores: {
              select: {
                atributoId: true,
                valorAtributoId: true,
                atributo: { select: { codigo: true, nombre: true } },
                valor: { select: { codigo: true, etiqueta: true } },
              },
              orderBy: { atributo: { orden: 'asc' } },
            },
          },
        },
      },
    });
  }

  async catalogoDisenos(token: string) {
    const enlace = await this.validarToken(token);
    return this.listarDisenosPedido(enlace.pedidoId);
  }

  async catalogoTallas(token: string, tipoProductoId?: string) {
    const enlace = await this.validarToken(token);
    const grupos = await this.prisma.grupo.findMany({ where: { pedidoId: enlace.pedidoId }, select: { tipoProductoId: true, productosPermitidosIds: true } });
    const permitidos = [...new Set(grupos.flatMap(idsProductoDelGrupo))];
    return this.prisma.tallaCatalogo.findMany({
      where: {
        activo: true,
        tipoProducto: { activo: true },
        tipoProductoId: { in: permitidos, ...(tipoProductoId ? { equals: tipoProductoId } : {}) },
      },
      orderBy: [{ tipoProductoId: 'asc' }, { orden: 'asc' }],
    });
  }

  async catalogoUbicaciones(token: string) {
    await this.validarToken(token);
    return this.prisma.ubicacionPersonalizacion.findMany({
      where: { activo: true },
      include: { productos: { select: { tipoProductoId: true } } },
      orderBy: { orden: 'asc' },
    });
  }

  async catalogoAtributos(token: string) {
    await this.validarToken(token);
    return this.prisma.atributo.findMany({
      where: { activo: true },
      include: { valores: { where: { activo: true }, orderBy: { orden: 'asc' } } },
      orderBy: { orden: 'asc' },
    });
  }

  async imagenMockup(token: string, versionId: string) {
    const enlace = await this.validarToken(token);
    const version = await this.prisma.disenoVersion.findFirst({
      where: {
        id: versionId,
        estado: 'APROBADO',
        diseno: {
          pedidoId: enlace.pedidoId,
          activo: true,
          versionAprobadaId: versionId,
        },
      },
      select: { imagenUrl: true },
    });
    if (!version) throw new NotFoundException('Mockup aprobado no encontrado en el pedido.');
    return this.mockups.firmar(version.imagenUrl);
  }

  async confirmarLista(token: string) {
    const enlace = await this.validarToken(token);
    const resultado = await this.bloques.cerrarListaPorEnlace(enlace.pedidoId, enlace.id);

    return {
      pedido: enlace.pedido,
      bloque: 'LISTA',
      estado: 'CERRADO',
      canal: 'CLIENTE_ENLACE',
      versionId: resultado.versionId,
    };
  }

  private async mutarLista<T>(
    token: string,
    operar: (tx: Prisma.TransactionClient, pedidoId: string, enlaceId: string) => Promise<T>,
  ) {
    const hash = this.hash(token);
    const inicial = await this.prisma.enlaceClientePedido.findUnique({
      where: { tokenHash: hash },
      select: { pedidoId: true },
    });
    if (!inicial) throw new NotFoundException('Enlace no encontrado.');

    return transaccionConPedidoBloqueado(this.prisma, inicial.pedidoId, async (tx) => {
      const enlace = await tx.enlaceClientePedido.findUnique({
        where: { tokenHash: hash },
        include: { pedido: { select: { estado: true } } },
      });
      if (!enlace || enlace.revocadoEn || enlace.expiraEn <= new Date() || ESTADOS_SIN_EDICION.includes(enlace.pedido.estado)) {
        throw new GoneException('El enlace ya no autoriza cambios.');
      }
      const lista = await tx.bloquePedido.findUnique({
        where: { pedidoId_tipo: { pedidoId: enlace.pedidoId, tipo: 'LISTA' } },
        select: { estado: true },
      });
      if (lista?.estado === 'CERRADO') throw new GoneException('La Lista ya está cerrada.');
      const auditada = this.auditoria.auditar(tx, { pedidoId: enlace.pedidoId, actor: { enlaceId: enlace.id } });
      return operar(auditada, enlace.pedidoId, enlace.id);
    });
  }

  async crearParticipante(token: string, grupoId: string, dto: CreateParticipanteDto) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const grupo = await tx.grupo.findFirst({ where: { id: grupoId, pedidoId }, select: { id: true } });
      if (!grupo) throw new NotFoundException('Grupo no encontrado en el pedido.');
      const nombrePersona = sanitizarTexto(dto.nombrePersona);
      if (!nombrePersona) throw new BadRequestException('El nombre del participante no puede quedar vacío.');
      return tx.participante.create({ data: { grupoId, nombrePersona } });
    });
  }

  async actualizarParticipante(token: string, id: string, dto: UpdateParticipanteDto) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const participante = await tx.participante.findFirst({ where: { id, grupo: { pedidoId } }, select: { id: true } });
      if (!participante) throw new NotFoundException('Participante no encontrado en el pedido.');
      const nombrePersona = sanitizarTexto(dto.nombrePersona);
      if (!nombrePersona) throw new BadRequestException('El nombre del participante no puede quedar vacío.');
      return tx.participante.update({ where: { id }, data: { nombrePersona } });
    });
  }

  async eliminarParticipante(token: string, id: string) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const participante = await tx.participante.findFirst({ where: { id, grupo: { pedidoId } }, select: { id: true } });
      if (!participante) throw new NotFoundException('Participante no encontrado en el pedido.');
      await tx.participante.delete({ where: { id } });
      return { id, eliminado: true };
    });
  }

  async crearPrenda(token: string, dto: CreatePrendaDto) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const grupo = await tx.grupo.findFirst({ where: { id: dto.grupoId, pedidoId } });
      if (!grupo) throw new NotFoundException('Grupo no encontrado en el pedido.');
      const participante = await tx.participante.findFirst({ where: { id: dto.participanteId, grupoId: grupo.id }, select: { id: true } });
      if (!participante) throw new BadRequestException('El participante no pertenece al grupo.');
      const tipoProductoId = productoDelGrupo(grupo, dto.tipoProductoId);
      if (dto.disenoId) {
        const diseno = await tx.diseno.findFirst({
          where: { id: dto.disenoId, pedidoId, activo: true, tipoJugador: dto.esArquero ? 'ARQUERO' : 'JUGADOR', productosPermitidos: { some: { tipoProductoId } } },
          select: { id: true },
        });
        if (!diseno) throw new BadRequestException('Diseño incompatible con la prenda.');
      }
      await validarCorteIndividual(tx, grupo.corteValorId, dto.corteValorId);
      return tx.prenda.create({
        data: {
          participanteId: dto.participanteId, grupoId: grupo.id,
          tipoProductoId, politicaNumeracion: grupo.politicaNumeracion,
          tallaId: dto.tallaId ?? null, tallaShortId: dto.tallaShortId ?? null,
          ...(dto.corteValorId != null ? { corteValorId: dto.corteValorId } : {}),
          disenoId: dto.disenoId ?? null, numero: sanitizarTexto(dto.numero),
          nombreEnPrenda: sanitizarTexto(dto.nombreEnPrenda),
          genero: dto.genero ?? Genero.SIN_ESPECIFICAR,
          tipoPrenda: dto.tipoPrenda ?? TipoPrenda.VENTA, esArquero: dto.esArquero ?? false,
        },
      });
    });
  }

  async actualizarPrenda(token: string, id: string, dto: UpdatePrendaDto) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const actual = await tx.prenda.findFirst({ where: { id, grupo: { pedidoId } }, include: { grupo: true, personalizaciones: true, excepciones: { include: { atributo: true } } } });
      if (!actual) throw new NotFoundException('Prenda no encontrada en el pedido.');
      const tipoProductoId = dto.tipoProductoId === undefined ? actual.tipoProductoId : productoDelGrupo(actual.grupo, dto.tipoProductoId);
      const cambioProducto = tipoProductoId !== actual.tipoProductoId;
      const disenoId = dto.disenoId === undefined && !cambioProducto ? actual.disenoId : dto.disenoId ?? null;
      if (cambioProducto) {
        const producto = await tx.tipoProducto.findFirst({ where: { id: tipoProductoId, activo: true }, select: { cantidadShorts: true } });
        if (!producto) throw new BadRequestException('El producto debe estar activo.');
        if (!producto.cantidadShorts && dto.tallaShortId) throw new BadRequestException('El producto no incluye short.');
        const ubicaciones = actual.personalizaciones.map((item) => item.ubicacionId);
        if (ubicaciones.length && await tx.ubicacionTipoProducto.count({ where: { tipoProductoId, ubicacionId: { in: ubicaciones } } }) !== ubicaciones.length) throw new BadRequestException('Solicita a Recepción revisar las personalizaciones antes de cambiar el producto.');
        if (disenoId !== actual.disenoId && actual.excepciones.length) throw new BadRequestException('Solicita a Recepción revisar las excepciones antes de cambiar el producto.');
      }
      const esArquero = dto.esArquero ?? actual.esArquero;
      if (disenoId) {
        const diseno = await tx.diseno.findFirst({
          where: { id: disenoId, pedidoId, activo: true, tipoJugador: esArquero ? 'ARQUERO' : 'JUGADOR', productosPermitidos: { some: { tipoProductoId } } },
          select: { id: true },
        });
        if (!diseno) throw new BadRequestException('Diseño incompatible con la prenda.');
      }
      await validarCorteIndividual(tx, actual.grupo?.corteValorId, dto.corteValorId);
      return tx.prenda.update({
        where: { id },
        data: {
          ...(dto.corteValorId != null ? { corteValorId: dto.corteValorId } : {}),
          ...(cambioProducto ? { tipoProductoId } : {}),
          ...(cambioProducto || dto.tallaId !== undefined ? { tallaId: dto.tallaId ?? null } : {}),
          ...(cambioProducto || dto.tallaShortId !== undefined ? { tallaShortId: dto.tallaShortId ?? null } : {}),
          ...(cambioProducto || dto.disenoId !== undefined ? { disenoId } : {}),
          ...(dto.numero !== undefined ? { numero: sanitizarTexto(dto.numero) } : {}),
          ...(dto.nombreEnPrenda !== undefined ? { nombreEnPrenda: sanitizarTexto(dto.nombreEnPrenda) } : {}),
          ...(dto.genero !== undefined ? { genero: dto.genero } : {}),
          ...(dto.tipoPrenda !== undefined ? { tipoPrenda: dto.tipoPrenda } : {}),
          ...(dto.esArquero !== undefined ? { esArquero: dto.esArquero } : {}),
        },
      });
    });
  }

  async eliminarPrenda(token: string, id: string) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const prenda = await tx.prenda.findFirst({ where: { id, grupo: { pedidoId } }, select: { id: true } });
      if (!prenda) throw new NotFoundException('Prenda no encontrada en el pedido.');
      await tx.prenda.delete({ where: { id } });
      return { id, eliminado: true };
    });
  }

  async crearExcepcion(token: string, dto: CreateExcepcionDto) {
    return this.mutarLista(token, async (tx, pedidoId, enlaceId) => {
      const prenda = await tx.prenda.findFirst({ where: { id: dto.prendaId, grupo: { pedidoId } } });
      if (!prenda) throw new NotFoundException('Prenda no encontrada en el pedido.');
      if (!prenda.disenoId) throw new BadRequestException('La prenda necesita diseño para tener excepciones.');
      const base = await valorBaseExcepcion(tx, prenda, dto.atributoId);
      if (!base || base === dto.valorAtributoId) throw new BadRequestException('La excepción no difiere del valor configurado.');
      return tx.excepcionPrenda.create({
        data: { prendaId: prenda.id, atributoId: dto.atributoId, valorAtributoId: dto.valorAtributoId, motivo: sanitizarTexto(dto.motivo), creadoPorEnlaceId: enlaceId },
      });
    });
  }

  async eliminarExcepcion(token: string, id: string) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const excepcion = await tx.excepcionPrenda.findFirst({ where: { id, prenda: { grupo: { pedidoId } } }, select: { id: true } });
      if (!excepcion) throw new NotFoundException('Excepción no encontrada en el pedido.');
      await tx.excepcionPrenda.delete({ where: { id } });
      return { id, eliminado: true };
    });
  }

  async actualizarExcepcion(token: string, id: string, dto: ActualizarExcepcionDto) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      if (dto.valorAtributoId === undefined && dto.motivo === undefined) throw new BadRequestException('Indique un campo para actualizar.');
      const actual = await tx.excepcionPrenda.findFirst({
        where: { id, prenda: { grupo: { pedidoId } } },
        select: { atributoId: true, prenda: { select: { disenoId: true, grupoId: true } } },
      });
      if (!actual) throw new NotFoundException('Excepción no encontrada en el pedido.');
      if (dto.valorAtributoId !== undefined) {
        const base = await valorBaseExcepcion(tx, actual.prenda, actual.atributoId);
        const valor = await tx.valorAtributo.findFirst({
          where: { id: dto.valorAtributoId, atributoId: actual.atributoId, activo: true }, select: { id: true },
        });
        if (!base || base === dto.valorAtributoId || !valor) throw new BadRequestException('Valor inválido para la excepción.');
      }
      return tx.excepcionPrenda.update({
        where: { id },
        data: {
          ...(dto.valorAtributoId !== undefined ? { valorAtributoId: dto.valorAtributoId } : {}),
          ...(dto.motivo !== undefined ? { motivo: sanitizarTexto(dto.motivo) } : {}),
        },
      });
    });
  }

  async crearPersonalizacion(token: string, dto: CreatePersonalizacionDto) {
    return this.mutarLista(token, async (tx, pedidoId, enlaceId) => {
      const prenda = await tx.prenda.findFirst({ where: { id: dto.prendaId, grupo: { pedidoId } } });
      if (!prenda) throw new NotFoundException('Prenda no encontrada en el pedido.');
      const ubicacion = await tx.ubicacionTipoProducto.findUnique({
        where: { ubicacionId_tipoProductoId: { ubicacionId: dto.ubicacionId, tipoProductoId: prenda.tipoProductoId } },
        select: { ubicacionId: true },
      });
      if (!ubicacion || !dto.contenido.trim()) throw new BadRequestException('Ubicación o contenido inválido.');
      return tx.personalizacion.create({
        data: { prendaId: prenda.id, ubicacionId: dto.ubicacionId, contenido: dto.contenido, creadoPorEnlaceId: enlaceId },
      });
    });
  }

  async eliminarPersonalizacion(token: string, id: string) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      const personalizacion = await tx.personalizacion.findFirst({ where: { id, prenda: { grupo: { pedidoId } } }, select: { id: true } });
      if (!personalizacion) throw new NotFoundException('Personalización no encontrada en el pedido.');
      await tx.personalizacion.delete({ where: { id } });
      return { id, eliminado: true };
    });
  }

  async actualizarPersonalizacion(token: string, id: string, dto: ActualizarPersonalizacionDto) {
    return this.mutarLista(token, async (tx, pedidoId) => {
      if (dto.ubicacionId === undefined && dto.contenido === undefined) throw new BadRequestException('Indique un campo para actualizar.');
      const actual = await tx.personalizacion.findFirst({
        where: { id, prenda: { grupo: { pedidoId } } },
        select: { prenda: { select: { tipoProductoId: true } } },
      });
      if (!actual) throw new NotFoundException('Personalización no encontrada en el pedido.');
      if (dto.contenido !== undefined && !dto.contenido.trim()) throw new BadRequestException('El contenido no puede estar vacío.');
      if (dto.ubicacionId !== undefined) {
        const ubicacion = await tx.ubicacionTipoProducto.findUnique({
          where: { ubicacionId_tipoProductoId: { ubicacionId: dto.ubicacionId, tipoProductoId: actual.prenda.tipoProductoId } },
          select: { ubicacionId: true },
        });
        if (!ubicacion) throw new BadRequestException('Ubicación incompatible con el producto.');
      }
      return tx.personalizacion.update({
        where: { id },
        data: {
          ...(dto.ubicacionId !== undefined ? { ubicacionId: dto.ubicacionId } : {}),
          ...(dto.contenido !== undefined ? { contenido: dto.contenido } : {}),
        },
      });
    });
  }
}
