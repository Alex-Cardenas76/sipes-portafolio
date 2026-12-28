import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CanalAprobacion, Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { CODIGO_ATRIBUTO_CORTE } from '../../../core/utils/reglas-comerciales';
import { ActualizarColorVersionDto, ActualizarDisenoDto, CrearColorPedidoDto, CrearDisenoDto, GuardarConfiguracionDto, VincularColorVersionDto } from './dto/diseno.dto';
import { MockupStorageService } from './mockup-storage.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

const detalle = Prisma.validator<Prisma.DisenoInclude>()({
  productosPermitidos: { include: { tipoProducto: true } },
  configuracion: { include: { valores: { include: { atributo: true, valor: true } } } },
  versiones: { orderBy: { numero: 'desc' }, include: { colores: { orderBy: { orden: 'asc' } } } },
});

@Injectable()
export class DisenoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mockups: MockupStorageService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private conPedidoBloqueado<T>(
    pedidoId: string,
    actorId: string,
    operar: (tx: Prisma.TransactionClient) => Promise<T>,
    motivo?: string | null,
  ): Promise<T> {
    return this.auditoria.transaccion(pedidoId, { usuarioId: actorId }, operar, motivo);
  }

  async crear(pedidoId: string, dto: CrearDisenoDto, actorId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    const productos = [...new Set(dto.tipoProductoIds)];
    const activos = await this.prisma.tipoProducto.count({ where: { id: { in: productos }, activo: true } });
    if (activos !== productos.length || !productos.length) throw new BadRequestException('Indique productos compatibles activos.');
    try {
      return await this.conPedidoBloqueado(pedidoId, actorId, (tx) => tx.diseno.create({
          data: {
            pedidoId,
            nombre: sanitizarTexto(dto.nombre),
            tipoJugador: dto.tipoJugador,
            creadoPorId: actorId,
            configuracion: { create: {} },
            productosPermitidos: { create: productos.map((tipoProductoId) => ({ tipoProductoId })) },
          },
          include: detalle,
        }));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Ya existe un diseño con ese nombre en el pedido.');
      }
      throw error;
    }
  }

  async listar(pedidoId: string) {
    return this.prisma.diseno.findMany({ where: { pedidoId }, orderBy: { nombre: 'asc' }, include: detalle });
  }

  async obtener(id: string) {
    const diseno = await this.prisma.diseno.findUnique({ where: { id }, include: detalle });
    if (!diseno) throw new NotFoundException('Diseño no encontrado.');
    return diseno;
  }

  async actualizar(id: string, dto: ActualizarDisenoDto, actorId: string) {
    const diseno = await this.prisma.diseno.findUnique({
      where: { id },
      select: { id: true, pedidoId: true },
    });
    if (!diseno) throw new NotFoundException('Diseño no encontrado.');
    if (dto.nombre === undefined && dto.activo === undefined) {
      throw new BadRequestException('Indique el nombre o el estado del diseño.');
    }

    const nombre = dto.nombre === undefined ? undefined : sanitizarTexto(dto.nombre);
    if (dto.nombre !== undefined && !nombre) {
      throw new BadRequestException('El nombre del diseño no puede quedar vacío.');
    }

    try {
      return await this.conPedidoBloqueado(diseno.pedidoId, actorId, async (tx) => {
        const vigente = await tx.diseno.findUnique({
          where: { id },
          select: { activo: true },
        });
        if (!vigente) throw new NotFoundException('Diseño no encontrado.');

        if (vigente.activo && dto.activo === false) {
          const prendasAsignadas = await tx.prenda.count({ where: { disenoId: id } });
          if (prendasAsignadas > 0) {
            throw new ConflictException('No se puede desactivar un diseño asignado a prendas.');
          }
        }

        await tx.diseno.update({
          where: { id },
          data: {
            ...(nombre !== undefined ? { nombre } : {}),
            ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
          },
        });
        return tx.diseno.findUnique({ where: { id }, include: detalle });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Ya existe un diseño con ese nombre en el pedido.');
      }
      throw error;
    }
  }

  async cambiarCompatibilidad(id: string, tipoProductoIds: string[], actorId: string) {
    const diseno = await this.obtener(id);
    const productos = [...new Set(tipoProductoIds)];
    if (!productos.length) throw new BadRequestException('Un diseño activo necesita productos compatibles.');
    const activos = await this.prisma.tipoProducto.count({ where: { id: { in: productos }, activo: true } });
    if (activos !== productos.length) throw new BadRequestException('Hay un producto inexistente o inactivo.');
    await this.conPedidoBloqueado(diseno.pedidoId, actorId, async (tx) => {
      const prendasIncompatibles = await tx.prenda.count({
        where: { disenoId: id, tipoProductoId: { notIn: productos } },
      });
      if (prendasIncompatibles) throw new ConflictException('Hay prendas asignadas a un producto que intenta retirar.');
      const anteriores = await tx.disenoTipoProducto.findMany({ where: { disenoId: id }, select: { tipoProductoId: true } });
      await tx.disenoTipoProducto.deleteMany({ where: { disenoId: id } });
      await tx.disenoTipoProducto.createMany({ data: productos.map((tipoProductoId) => ({ disenoId: id, tipoProductoId })) });
      const antes = anteriores.map((fila) => fila.tipoProductoId).sort().join(',');
      const despues = [...productos].sort().join(',');
      if (antes !== despues) {
        await this.auditoria.registrarCampo(tx, { pedidoId: diseno.pedidoId, actor: { usuarioId: actorId } }, 'Diseno', id, 'productosCompatibles', antes, despues);
      }
    });
    return this.obtener(diseno.id);
  }

  async guardarConfiguracion(id: string, dto: GuardarConfiguracionDto, actorId: string) {
    const diseno = await this.obtener(id);
    if (!diseno.configuracion) throw new ConflictException('El diseño no tiene configuración técnica.');
    const atributos = new Set<string>();
    for (const valor of dto.valores) {
      if (atributos.has(valor.atributoId)) throw new BadRequestException('Atributo repetido en la solicitud.');
      atributos.add(valor.atributoId);
      const existe = await this.prisma.valorAtributo.findFirst({
        where: { id: valor.valorAtributoId, atributoId: valor.atributoId, activo: true, atributo: { activo: true } },
        select: { id: true, atributo: { select: { codigo: true } } },
      });
      if (!existe) throw new BadRequestException('El valor no pertenece a un atributo activo.');
      if (existe.atributo.codigo === CODIGO_ATRIBUTO_CORTE) throw new BadRequestException('El corte se define en el grupo, no en la configuración del diseño.');
    }
    await this.conPedidoBloqueado(diseno.pedidoId, actorId, async (tx) => {
      const contexto = { pedidoId: diseno.pedidoId, actor: { usuarioId: actorId } };
      for (const valor of dto.valores) {
        const clave = { configuracionDisenoId_atributoId: { configuracionDisenoId: diseno.configuracion!.id, atributoId: valor.atributoId } };
        const previo = await tx.valorConfiguracionDiseno.findUnique({ where: clave });
        const guardado = await tx.valorConfiguracionDiseno.upsert({
          where: clave,
          update: { valorAtributoId: valor.valorAtributoId },
          create: { configuracionDisenoId: diseno.configuracion!.id, ...valor },
        });
        if (!previo) {
          await this.auditoria.registrarCreacion(tx, contexto, 'ValorConfiguracionDiseno', guardado);
        } else if (previo.valorAtributoId !== guardado.valorAtributoId) {
          await this.auditoria.registrarCampo(tx, contexto, 'ValorConfiguracionDiseno', guardado.id, 'valorAtributoId', previo.valorAtributoId, guardado.valorAtributoId);
        }
      }
    });
    return this.obtener(id);
  }

  async eliminar(id: string, actorId: string) {
    const diseno = await this.prisma.diseno.findUnique({ where: { id }, select: { pedidoId: true } });
    if (!diseno) throw new NotFoundException('Diseño no encontrado.');

    const imagenes = await this.conPedidoBloqueado(diseno.pedidoId, actorId, async (tx) => {
      const bloque = await tx.bloquePedido.findUnique({
        where: { pedidoId_tipo: { pedidoId: diseno.pedidoId, tipo: 'DISENO' } },
        select: { estado: true },
      });
      if (bloque?.estado !== 'ABIERTO') {
        throw new ConflictException('Abre el bloque de Diseño para poder eliminar un diseño.');
      }
      if (await tx.prenda.count({ where: { disenoId: id } })) {
        throw new ConflictException('Reasigna las prendas vinculadas antes de eliminar el diseño.');
      }
      if (await tx.preparacionProduccionDetalle.count({ where: { disenoId: id } })) {
        throw new ConflictException('El diseño está vinculado a una preparación y debe conservarse.');
      }

      const versiones = await tx.disenoVersion.findMany({
        where: { disenoId: id },
        select: { estado: true, congeladaEn: true, imagenUrl: true },
      });
      if (versiones.some(({ congeladaEn }) => congeladaEn)) {
        throw new ConflictException('El diseño forma parte de un cierre histórico y debe conservarse.');
      }
      if (versiones.some(({ estado }) => estado !== 'BORRADOR')) {
        throw new ConflictException('El diseño tiene versiones propuestas o revisadas. Puedes desactivarlo para conservar su historial.');
      }

      // Los disparadores necesitan consultar los padres mientras se eliminan sus hijos.
      await tx.disenoVersionColor.deleteMany({ where: { disenoVersion: { disenoId: id } } });
      await tx.valorConfiguracionDiseno.deleteMany({ where: { configuracionDiseno: { disenoId: id } } });
      await tx.configuracionDiseno.deleteMany({ where: { disenoId: id } });
      await tx.disenoTipoProducto.deleteMany({ where: { disenoId: id } });
      await tx.disenoVersion.deleteMany({ where: { disenoId: id } });
      await tx.diseno.delete({ where: { id } });
      return [...new Set(versiones.map(({ imagenUrl }) => imagenUrl))];
    });
    await Promise.allSettled(imagenes.map(async (imagen) => this.mockups.eliminar(imagen)));
  }

  async crearVersion(disenoId: string, file: Express.Multer.File, actorId: string) {
    const diseno = await this.prisma.diseno.findUnique({
      where: { id: disenoId },
      select: { id: true, pedidoId: true, activo: true },
    });
    if (!diseno) throw new NotFoundException('Diseño no encontrado.');
    if (!diseno.activo) throw new ConflictException('No se pueden crear versiones de un diseño inactivo.');

    const almacenado = await this.mockups.subir(diseno.pedidoId, disenoId, file);
    try {
      return await this.conPedidoBloqueado(diseno.pedidoId, actorId, async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Diseno" WHERE id = ${disenoId} FOR UPDATE`;
        const vigente = await tx.diseno.findUnique({ where: { id: disenoId }, select: { activo: true } });
        if (!vigente?.activo) throw new ConflictException('El diseño fue desactivado.');
        const versionAnterior = await tx.disenoVersion.findFirst({
          where: { disenoId },
          orderBy: { numero: 'desc' },
          include: { colores: { orderBy: [{ orden: 'asc' }, { id: 'asc' }] } },
        });
        if (versionAnterior?.estado === 'BORRADOR') {
          throw new ConflictException('Ya hay un borrador. Reemplaza la imagen en esa versión.');
        }
        if (versionAnterior?.estado === 'PROPUESTO') {
          throw new ConflictException('La última versión está en revisión. Registra su aprobación o rechazo.');
        }
        const numero = (versionAnterior?.numero ?? 0) + 1;

        const nueva = await tx.disenoVersion.create({
          data: {
            disenoId,
            numero,
            imagenUrl: almacenado.referencia,
            creadoPorId: actorId,
          },
        });

        if (versionAnterior?.colores.length) {
          await tx.disenoVersionColor.createMany({
            data: versionAnterior.colores.map((color) => ({
              disenoVersionId: nueva.id,
              colorPedidoId: color.colorPedidoId,
              nombreCongelado: color.nombreCongelado,
              codigoHexCongelado: color.codigoHexCongelado,
              referenciaFisicaCongelada: color.referenciaFisicaCongelada,
              cmykCCongelado: color.cmykCCongelado,
              cmykMCongelado: color.cmykMCongelado,
              cmykYCongelado: color.cmykYCongelado,
              cmykKCongelado: color.cmykKCongelado,
              rol: color.rol,
              rolDetalle: color.rolDetalle,
              orden: color.orden,
            })),
          });
        }

        return tx.disenoVersion.findUnique({
          where: { id: nueva.id },
          include: { colores: { orderBy: [{ orden: 'asc' }, { id: 'asc' }] } },
        });
      });
    } catch (error) {
      await this.mockups.eliminar(almacenado.referencia).catch(() => undefined);
      throw error;
    }
  }

  async cambiarImagenBorrador(versionId: string, file: Express.Multer.File, actorId: string) {
    const version = await this.prisma.disenoVersion.findUnique({
      where: { id: versionId },
      include: { diseno: { select: { pedidoId: true, activo: true } } },
    });
    if (!version) throw new NotFoundException('Versión no encontrada.');
    if (version.estado !== 'BORRADOR' || !version.diseno.activo) {
      throw new ConflictException('La imagen solo cambia en un borrador de diseño activo.');
    }

    const almacenado = await this.mockups.subir(version.diseno.pedidoId, version.disenoId, file);
    try {
      await this.conPedidoBloqueado(version.diseno.pedidoId, actorId, async (tx) => {
        const actualizado = await tx.disenoVersion.updateMany({
          where: {
            id: versionId, estado: 'BORRADOR', imagenUrl: version.imagenUrl,
            diseno: { activo: true, versiones: { none: { numero: { gt: version.numero } } } },
          },
          data: { imagenUrl: almacenado.referencia },
        });
        if (!actualizado.count) throw new ConflictException('La imagen cambió o la versión dejó de ser el último borrador editable.');
        await this.auditoria.registrarCampo(tx, { pedidoId: version.diseno.pedidoId, actor: { usuarioId: actorId } }, 'DisenoVersion', versionId, 'imagenUrl', version.imagenUrl, almacenado.referencia);
      });
    } catch (error) {
      await this.mockups.eliminar(almacenado.referencia).catch(() => undefined);
      throw error;
    }

    await this.mockups.eliminar(version.imagenUrl).catch(() => undefined);
    return this.prisma.disenoVersion.findUnique({ where: { id: versionId } });
  }

  async enlaceImagen(versionId: string) {
    const version = await this.prisma.disenoVersion.findUnique({
      where: { id: versionId },
      select: { imagenUrl: true },
    });
    if (!version) throw new NotFoundException('Versión no encontrada.');
    return this.mockups.firmar(version.imagenUrl);
  }

  async proponer(versionId: string, actorId: string) {
    const version = await this.prisma.disenoVersion.findUnique({
      where: { id: versionId },
      select: { id: true, numero: true, diseno: { select: { pedidoId: true } } },
    });
    if (!version) throw new NotFoundException('Versión no encontrada.');
    return this.conPedidoBloqueado(version.diseno.pedidoId, actorId, async (tx) => {
      const actualizado = await tx.disenoVersion.updateMany({
        where: {
          id: versionId, estado: 'BORRADOR',
          diseno: { activo: true, versiones: { none: { numero: { gt: version.numero } } } },
        },
        data: { estado: 'PROPUESTO', propuestoPorId: actorId, propuestoEn: new Date() },
      });
      if (!actualizado.count) throw new ConflictException('Solo puede proponerse el último borrador de un diseño activo.');
      await this.auditoria.registrarCampo(tx, { pedidoId: version.diseno.pedidoId, actor: { usuarioId: actorId } }, 'DisenoVersion', versionId, 'estado', 'BORRADOR', 'PROPUESTO');
      return tx.disenoVersion.findUnique({ where: { id: versionId } });
    });
  }

  async aprobar(versionId: string, actorId: string) {
    const version = await this.prisma.disenoVersion.findUnique({
      where: { id: versionId },
      select: { id: true, numero: true, disenoId: true, diseno: { select: { pedidoId: true } } },
    });
    if (!version) throw new NotFoundException('Versión no encontrada.');
    return this.conPedidoBloqueado(version.diseno.pedidoId, actorId, async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Diseno" WHERE id = ${version.disenoId} FOR UPDATE`;
      const aprobado = await tx.disenoVersion.updateMany({
        where: {
          id: versionId, estado: 'PROPUESTO',
          diseno: { activo: true, versiones: { none: { numero: { gt: version.numero } } } },
        },
        data: { estado: 'APROBADO', aprobadoPorId: actorId, aprobadoEn: new Date(), canalAprobacion: CanalAprobacion.WHATSAPP },
      });
      if (!aprobado.count) throw new ConflictException('Solo puede aprobarse la última versión propuesta de un diseño activo.');
      await this.auditoria.registrarCampo(tx, { pedidoId: version.diseno.pedidoId, actor: { usuarioId: actorId } }, 'DisenoVersion', versionId, 'estado', 'PROPUESTO', 'APROBADO');
      await tx.diseno.update({ where: { id: version.disenoId }, data: { versionAprobadaId: versionId } });
      return tx.diseno.findUnique({ where: { id: version.disenoId }, include: detalle });
    });
  }

  async rechazar(versionId: string, actorId: string, motivo?: string) {
    const version = await this.prisma.disenoVersion.findUnique({
      where: { id: versionId },
      select: { id: true, numero: true, diseno: { select: { pedidoId: true } } },
    });
    if (!version) throw new NotFoundException('Versión no encontrada.');
    return this.conPedidoBloqueado(version.diseno.pedidoId, actorId, async (tx) => {
      const rechazado = await tx.disenoVersion.updateMany({
        where: {
          id: versionId, estado: 'PROPUESTO',
          diseno: { activo: true, versiones: { none: { numero: { gt: version.numero } } } },
        },
        data: { estado: 'RECHAZADO', rechazadoPorId: actorId, rechazadoEn: new Date(), motivoRechazo: sanitizarTexto(motivo) },
      });
      if (!rechazado.count) throw new ConflictException('Solo puede rechazarse la última versión propuesta de un diseño activo.');
      await this.auditoria.registrarCampo(tx, { pedidoId: version.diseno.pedidoId, actor: { usuarioId: actorId }, motivo }, 'DisenoVersion', versionId, 'estado', 'PROPUESTO', 'RECHAZADO');
      return tx.disenoVersion.findUnique({ where: { id: versionId } });
    });
  }

  async crearColor(pedidoId: string, dto: CrearColorPedidoDto, actorId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    return this.conPedidoBloqueado(pedidoId, actorId, (tx) => tx.colorPedido.create({ data: { pedidoId, nombre: sanitizarTexto(dto.nombre), codigoHex: dto.codigoHex, referenciaFisica: sanitizarTexto(dto.referenciaFisica), cmykC: dto.cmykC, cmykM: dto.cmykM, cmykY: dto.cmykY, cmykK: dto.cmykK } }));
  }

  async listarColores(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    return this.prisma.colorPedido.findMany({ where: { pedidoId }, orderBy: [{ nombre: 'asc' }, { id: 'asc' }] });
  }

  async actualizarColor(colorId: string, dto: CrearColorPedidoDto, actorId: string) {
    const color = await this.prisma.colorPedido.findUnique({ where: { id: colorId }, select: { id: true, pedidoId: true } });
    if (!color) throw new NotFoundException('Color no encontrado.');
    return this.conPedidoBloqueado(color.pedidoId, actorId, (tx) => tx.colorPedido.update({ where: { id: colorId }, data: { ...dto, nombre: dto.nombre === undefined ? undefined : sanitizarTexto(dto.nombre), referenciaFisica: sanitizarTexto(dto.referenciaFisica) } }));
  }

  async vincularColor(versionId: string, dto: VincularColorVersionDto, actorId: string) {
    const version = await this.prisma.disenoVersion.findUnique({
      where: { id: versionId },
      select: { id: true, diseno: { select: { pedidoId: true } } },
    });
    if (!version) throw new NotFoundException('Versión no encontrada.');
    return this.conPedidoBloqueado(version.diseno.pedidoId, actorId, async (tx) => {
      const color = await tx.colorPedido.findFirst({
        where: { id: dto.colorPedidoId, pedidoId: version.diseno.pedidoId },
      });
      if (!color) throw new BadRequestException('El color no pertenece al pedido.');
      return tx.disenoVersionColor.create({
        data: {
          disenoVersionId: versionId,
          colorPedidoId: color.id,
          nombreCongelado: color.nombre,
          codigoHexCongelado: color.codigoHex,
          referenciaFisicaCongelada: color.referenciaFisica,
          cmykCCongelado: color.cmykC,
          cmykMCongelado: color.cmykM,
          cmykYCongelado: color.cmykY,
          cmykKCongelado: color.cmykK,
          rol: dto.rol,
          rolDetalle: sanitizarTexto(dto.rolDetalle),
          orden: dto.orden ?? 0,
        },
      });
    });
  }

  async actualizarColorVersion(id: string, dto: ActualizarColorVersionDto, actorId: string) {
    const existe = await this.prisma.disenoVersionColor.findUnique({
      where: { id },
      select: { id: true, disenoVersion: { select: { diseno: { select: { pedidoId: true } } } } },
    });
    if (!existe) throw new NotFoundException('Color de versión no encontrado.');
    return this.conPedidoBloqueado(existe.disenoVersion.diseno.pedidoId, actorId, (tx) => tx.disenoVersionColor.update({ where: { id }, data: { ...dto, nombreCongelado: sanitizarTexto(dto.nombreCongelado), referenciaFisicaCongelada: sanitizarTexto(dto.referenciaFisicaCongelada) } }));
  }

  async eliminarColorPedido(id: string, actorId: string) {
    const color = await this.prisma.colorPedido.findUnique({ where: { id }, select: { pedidoId: true } });
    if (!color) throw new NotFoundException('Color del pedido no encontrado.');

    return this.conPedidoBloqueado(color.pedidoId, actorId, async (tx) => {
      const usos = await tx.disenoVersion.findMany({
        where: { colores: { some: { colorPedidoId: id } } },
        orderBy: [{ diseno: { nombre: 'asc' } }, { numero: 'asc' }],
        select: { numero: true, diseno: { select: { nombre: true } } },
      });
      if (usos.length) {
        const referencias = usos.map(({ numero, diseno }) => `${diseno.nombre} (V${numero})`).join(', ');
        throw new ConflictException(`El color sigue asociado a ${referencias}.`);
      }
      const eliminado = await tx.colorPedido.deleteMany({ where: { id } });
      if (!eliminado.count) throw new NotFoundException('Color del pedido no encontrado.');
      return { id, eliminado: true };
    });
  }

  async quitarColorVersion(id: string, actorId: string) {
    const existe = await this.prisma.disenoVersionColor.findUnique({
      where: { id },
      select: { id: true, disenoVersion: { select: { diseno: { select: { pedidoId: true } } } } },
    });
    if (!existe) throw new NotFoundException('Color de versión no encontrado.');
    await this.conPedidoBloqueado(existe.disenoVersion.diseno.pedidoId, actorId, (tx) => tx.disenoVersionColor.delete({ where: { id } }));
    return { id, eliminado: true };
  }

  async diagnostico(pedidoId: string) {
    const disenos = await this.listar(pedidoId);
    const atributos = await this.prisma.atributo.findMany({ where: { activo: true, obligatorio: true }, select: { id: true } });
    const faltantes: Array<{ disenoId: string; motivo: string }> = [];
    if (!disenos.some((d) => d.activo)) faltantes.push({ disenoId: '', motivo: 'SIN_DISENOS_ACTIVOS' });
    for (const diseno of disenos.filter((d) => d.activo)) {
      if (!diseno.productosPermitidos.length) faltantes.push({ disenoId: diseno.id, motivo: 'SIN_PRODUCTOS_COMPATIBLES' });
      const aprobada = diseno.versiones.find((v) => v.id === diseno.versionAprobadaId);
      if (!aprobada) { faltantes.push({ disenoId: diseno.id, motivo: 'SIN_VERSION_APROBADA' }); continue; }
      if (diseno.versiones[0]?.id !== aprobada.id) {
        faltantes.push({ disenoId: diseno.id, motivo: 'ULTIMA_VERSION_SIN_APROBAR' });
      }
      for (const atributo of atributos) {
        if (!diseno.configuracion?.valores.some((v) => v.atributoId === atributo.id)) faltantes.push({ disenoId: diseno.id, motivo: 'ATRIBUTO_OBLIGATORIO_PENDIENTE' });
      }
      if (!aprobada.colores.length) faltantes.push({ disenoId: diseno.id, motivo: 'SIN_COLORES' });
      for (const color of aprobada.colores) {
        if (!color.codigoHexCongelado || [color.cmykCCongelado, color.cmykMCongelado, color.cmykYCongelado, color.cmykKCongelado].some((v) => v === null)) {
          faltantes.push({ disenoId: diseno.id, motivo: 'COLOR_INCOMPLETO' });
        }
      }
    }
    return { pedidoId, aptoParaCierre: faltantes.length === 0, faltantes };
  }
}
