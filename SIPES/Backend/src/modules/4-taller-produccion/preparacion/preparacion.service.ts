import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPreparacionProduccion, Prisma, TipoDocumentoComercial, TipoNotificacion } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { cierresVigentes } from '../../../core/utils/cierres-vigentes';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';
import { ANCHO_PARTE_BANDEROLA_CM, cantidadDeBanderolas, cargarFaltantesDeBanderolas, LARGO_PARTE_BANDEROLA_CM, resumirBanderolas } from '../banderolas/banderola-regalo';
import { TallerStorageService } from '../taller-storage.service';
import { GuardarEnlacesPreparacionDto, GuardarPartePreparacionDto } from './dto/preparacion.dto';
import { filasDeReferencia } from './lista-referencia';
import { partesHeredadas } from './partes-heredadas';
import { cortesUsados, DisenoCerrado, disenosUsados, ListaCerrada, telasDeLaVersion } from './referencia-aceptada';

const detalle = Prisma.validator<Prisma.PreparacionProduccionInclude>()({
  partes: { orderBy: { numero: 'asc' }, include: { telaValor: { select: { id: true, codigo: true, etiqueta: true } } } },
  detalles: {
    orderBy: { disenoId: 'asc' },
    include: { diseno: { select: { id: true, nombre: true } }, telaValor: { select: { id: true, codigo: true, etiqueta: true } } },
  },
  versionBloqueDiseno: { select: { id: true, numero: true } },
  versionBloqueLista: { select: { id: true, numero: true } },
});

function validarEnlace(valor: string | null | undefined, campo: string) {
  const texto = valor?.trim();
  if (!texto) return null;
  if (!/^https:\/\//i.test(texto) || /\s/.test(texto)) {
    throw new BadRequestException(`El enlace de ${campo} debe ser una dirección HTTPS válida.`);
  }
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    throw new BadRequestException(`El enlace de ${campo} debe ser una dirección HTTPS válida.`);
  }
  if (url.username || url.password) {
    throw new BadRequestException(`Quita las credenciales del enlace de ${campo}.`);
  }
  return texto;
}

@Injectable()
export class PreparacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificaciones: NotificacionesService,
    private readonly archivos: TallerStorageService,
  ) {}

  private async cargar(id: string) {
    const preparacion = await this.prisma.preparacionProduccion.findUnique({ where: { id }, include: detalle });
    if (!preparacion) throw new NotFoundException('Preparación no encontrada.');
    return preparacion;
  }

  private exigirEstado(preparacion: { estado: EstadoPreparacionProduccion }, permitidos: EstadoPreparacionProduccion[], accion: string) {
    if (!permitidos.includes(preparacion.estado)) {
      throw new ConflictException(`No se puede ${accion} una preparación en estado ${preparacion.estado}.`);
    }
  }

  /**
   * Versiones cerradas de Lista y Diseño de la preparación. La base obliga a que sean las de la confirmación firmada, así que
   * la referencia no cambia con las prendas o los diseños vivos mientras no haya una reapertura y una nueva aceptación.
   */
  private async cargarFuentes(preparacion: { versionBloqueListaId: string; versionBloqueDisenoId: string }) {
    const versiones = await this.prisma.versionBloque.findMany({
      where: { id: { in: [preparacion.versionBloqueListaId, preparacion.versionBloqueDisenoId] } },
      select: { id: true, contenido: true },
    });
    const contenido = (id: string) => versiones.find((version) => version.id === id)?.contenido ?? {};
    return {
      lista: contenido(preparacion.versionBloqueListaId) as ListaCerrada,
      diseno: contenido(preparacion.versionBloqueDisenoId) as DisenoCerrado,
    };
  }

  private async productosConShort(lista: ListaCerrada) {
    const codigos = [...new Set((lista.datos?.grupos ?? []).flatMap((grupo) =>
      grupo.participantes.flatMap((participante) => participante.prendas.map((prenda) => (prenda.producto ?? grupo.producto).codigo)),
    ))];
    const productos = await this.prisma.tipoProducto.findMany({ where: { codigo: { in: codigos }, cantidadShorts: { gt: 0 } }, select: { codigo: true } });
    return new Set(productos.map((producto) => producto.codigo));
  }

  private async telasPedido(fuentes: { lista: ListaCerrada; diseno: DisenoCerrado }) {
    const [catalogo, productosConShort] = await Promise.all([
      this.prisma.valorAtributo.findMany({ where: { atributo: { codigo: { equals: 'TELA', mode: 'insensitive' } } }, select: { id: true, codigo: true, etiqueta: true } }),
      this.productosConShort(fuentes.lista),
    ]);
    return telasDeLaVersion(fuentes.lista, fuentes.diseno, productosConShort, catalogo);
  }

  async listar(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    return this.prisma.preparacionProduccion.findMany({ where: { pedidoId }, orderBy: { numero: 'desc' }, include: detalle });
  }

  async obtener(id: string) {
    const preparacion = await this.cargar(id);
    const fuentes = await this.cargarFuentes(preparacion);
    const cubiertos = preparacion.detalles.map((item) => item.disenoId);
    return {
      ...preparacion,
      disenosPendientes: disenosUsados(fuentes.lista).filter((diseno) => !cubiertos.includes(diseno.id)),
      telasPedido: preparacion.formato === 'PARTES' ? await this.telasPedido(fuentes) : [],
      cortes: cortesUsados(fuentes.lista),
      banderolas: preparacion.formato === 'PARTES' ? await this.resumenBanderolas(preparacion) : [],
    };
  }

  /**
   * Lista nominal de la versión cerrada de la Lista de la preparación. No lee las prendas vivas, así que un cambio posterior de
   * Recepción no aparece sin una reapertura y una nueva aceptación.
   */
  async referencia(id: string) {
    const preparacion = await this.cargar(id);
    const fuentes = await this.cargarFuentes(preparacion);
    const aceptada = await this.prisma.proforma.findFirst({
      where: {
        pedidoId: preparacion.pedidoId,
        tipo: TipoDocumentoComercial.CONFIRMACION,
        versionBloqueListaId: preparacion.versionBloqueListaId,
        versionBloqueDisenoId: preparacion.versionBloqueDisenoId,
        confirmadaEn: { not: null },
      },
      select: { id: true },
    });
    return {
      preparacionId: preparacion.id,
      fuente: aceptada ? ('ACEPTADA' as const) : ('EN_CURSO' as const),
      cierreLista: preparacion.versionBloqueLista,
      cierreDiseno: preparacion.versionBloqueDiseno,
      filas: filasDeReferencia(fuentes.lista, fuentes.diseno, await this.productosConShort(fuentes.lista)),
    };
  }

  private async resumenBanderolas(preparacion: { pedidoId: string; partes: Array<{ id: string; banderolaNumero: number | null; imagenPreviewUrl: string | null }> }) {
    const cantidad = await cantidadDeBanderolas(this.prisma, preparacion.pedidoId);
    if (cantidad === 0) return [];
    const filas = await this.prisma.banderolaRegalo.findMany({ where: { pedidoId: preparacion.pedidoId }, orderBy: { numero: 'asc' } });
    return resumirBanderolas(cantidad, filas, preparacion.partes);
  }

  /** Una banderola se prepara solo cuando está acordada y Recepción ya subió la referencia del cliente. */
  private async exigirBanderolaPreparable(preparacion: { pedidoId: string; partes: Array<{ id: string; banderolaNumero: number | null }> }, numero: number | undefined, parteId: string | undefined) {
    if (!numero) throw new BadRequestException('Indique a qué banderola corresponde la parte (banderolaNumero).');
    if (numero > (await cantidadDeBanderolas(this.prisma, preparacion.pedidoId))) throw new ConflictException(`El pedido no tiene acordada la banderola ${numero}.`);
    const fila = await this.prisma.banderolaRegalo.findUnique({ where: { pedidoId_numero: { pedidoId: preparacion.pedidoId, numero } }, select: { referenciaUrl: true } });
    if (!fila?.referenciaUrl) throw new ConflictException(`La banderola ${numero} está en espera de la referencia del cliente que sube Recepción.`);
    if (preparacion.partes.some((parte) => parte.banderolaNumero === numero && parte.id !== parteId)) throw new ConflictException(`La banderola ${numero} ya tiene su parte.`);
  }

  private async exigirBanderolasCompletas(preparacion: { pedidoId: string; partes: Array<{ id: string; banderolaNumero: number | null; imagenPreviewUrl: string | null }> }) {
    const faltantes = await cargarFaltantesDeBanderolas(this.prisma, preparacion.pedidoId, preparacion.partes);
    if (faltantes.length > 0) throw new BadRequestException(faltantes.join(' '));
  }

  async crear(pedidoId: string, actor: ActorCambio) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (pedido.estado !== 'EN_DISENO') throw new ConflictException('La preparación solo se crea durante EN_DISENO.');
    const id = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const cierres = await cierresVigentes(tx, pedidoId);
      const ultima = await tx.preparacionProduccion.aggregate({ where: { pedidoId }, _max: { numero: true } });
      const anterior = await tx.preparacionProduccion.findFirst({
        where: { pedidoId, formato: 'PARTES', estado: EstadoPreparacionProduccion.INVALIDADA, partes: { some: {} } },
        orderBy: { numero: 'desc' },
        include: { partes: { orderBy: { numero: 'asc' } } },
      });
      const preparacion = await tx.preparacionProduccion.create({
        data: {
          pedidoId,
          formato: 'PARTES',
          numero: (ultima._max.numero ?? 0) + 1,
          versionBloqueDisenoId: cierres.diseno.id,
          versionBloqueListaId: cierres.lista.id,
          creadoPorId: actor.usuarioId,
          heredaDeId: anterior?.id ?? null,
        },
        select: { id: true },
      });
      for (const parte of anterior?.partes ?? []) {
        await tx.preparacionParte.create({ data: partesHeredadas(preparacion.id, parte) });
      }
      return preparacion.id;
    });
    return this.obtener(id);
  }

  async guardarParte(id: string, parteId: string | undefined, dto: GuardarPartePreparacionDto, preview: Express.Multer.File | undefined, actor: ActorCambio) {
    const preparacion = await this.cargar(id);
    if (preparacion.formato !== 'PARTES') throw new ConflictException('Este intento usa fichas por diseño.');
    this.exigirEstado(preparacion, [EstadoPreparacionProduccion.BORRADOR, EstadoPreparacionProduccion.OBSERVADA], 'editar');
    const pedido = await this.prisma.pedido.findUnique({ where: { id: preparacion.pedidoId }, select: { estado: true } });
    if (pedido?.estado !== 'EN_DISENO') throw new ConflictException('El pedido debe estar EN_DISENO.');
    if (dto.tipo !== 'TELA' && dto.tipo !== 'RIB' && dto.tipo !== 'BANDEROLA') throw new BadRequestException('Tipo de parte no válido.');
    const esBanderola = dto.tipo === 'BANDEROLA';
    if (!esBanderola && (!dto.anchoCm || !dto.largoCm)) throw new BadRequestException('Indique el ancho y el largo de la parte.');
    if (!esBanderola && dto.banderolaNumero !== undefined) throw new BadRequestException('Solo la parte de una banderola lleva número de banderola.');
    const telas = await this.telasPedido(await this.cargarFuentes(preparacion));
    if (dto.tipo === 'TELA' && !telas.some((tela) => tela.id === dto.telaValorId)) throw new BadRequestException('La tela no pertenece a las prendas del pedido.');
    if (dto.tipo === 'RIB' && dto.telaValorId) throw new BadRequestException('RIB se registra sin tela.');
    const existente = parteId ? preparacion.partes.find((parte) => parte.id === parteId) : undefined;
    if (parteId && !existente) throw new NotFoundException('La parte no pertenece a esta preparación.');
    if (existente && (existente.tipo === 'BANDEROLA') !== esBanderola) throw new BadRequestException('No se puede convertir una parte en banderola ni una banderola en otra parte.');
    if (esBanderola) await this.exigirBanderolaPreparable(preparacion, dto.banderolaNumero, existente?.id);
    const almacenado = preview ? await this.archivos.subirPreview('preparacion', preview) : null;
    try {
      await this.auditoria.transaccion(preparacion.pedidoId, actor, async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT id FROM "PreparacionProduccion" WHERE id = ${id} FOR UPDATE`);
        const numero = existente?.numero ?? ((await tx.preparacionParte.aggregate({ where: { preparacionProduccionId: id }, _max: { numero: true } }))._max.numero ?? 0) + 1;
        const data = {
          numero,
          tipo: dto.tipo,
          telaValorId: dto.tipo === 'TELA' ? dto.telaValorId! : null,
          anchoCm: esBanderola ? ANCHO_PARTE_BANDEROLA_CM : dto.anchoCm!,
          largoCm: esBanderola ? LARGO_PARTE_BANDEROLA_CM : dto.largoCm!,
          banderolaNumero: esBanderola ? dto.banderolaNumero! : null,
          pendienteVerificacion: false,
          ...(almacenado ? { imagenPreviewUrl: almacenado.referencia, imagenPreviewCompartida: false } : {}),
        };
        if (existente) await tx.preparacionParte.update({ where: { id: existente.id }, data });
        else await tx.preparacionParte.create({ data: { ...data, preparacionProduccionId: id } });
      });
    } catch (error) {
      if (almacenado) await this.archivos.eliminar(almacenado.referencia).catch(() => undefined);
      throw error;
    }
    if (existente?.imagenPreviewUrl && almacenado && !existente.imagenPreviewCompartida) await this.archivos.eliminar(existente.imagenPreviewUrl).catch(() => undefined);
    return this.obtener(id);
  }

  async eliminarParte(id: string, parteId: string, actor: ActorCambio) {
    const preparacion = await this.cargar(id);
    if (preparacion.formato !== 'PARTES') throw new ConflictException('Este intento usa fichas por diseño.');
    this.exigirEstado(preparacion, [EstadoPreparacionProduccion.BORRADOR, EstadoPreparacionProduccion.OBSERVADA], 'editar');
    const parte = preparacion.partes.find((item) => item.id === parteId);
    if (!parte) throw new NotFoundException('La parte no pertenece a esta preparación.');
    await this.auditoria.transaccion(preparacion.pedidoId, actor, async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM "PreparacionProduccion" WHERE id = ${id} FOR UPDATE`);
      const ultima = await tx.preparacionParte.findFirst({
        where: { preparacionProduccionId: id },
        orderBy: { numero: 'desc' },
        select: { id: true },
      });
      if (ultima?.id !== parteId) {
        throw new ConflictException('Solo se puede eliminar la última parte de la preparación. Edita esta parte para corregirla.');
      }
      await tx.preparacionParte.delete({ where: { id: parteId } });
    });
    if (parte.imagenPreviewUrl && !parte.imagenPreviewCompartida) await this.archivos.eliminar(parte.imagenPreviewUrl).catch(() => undefined);
    return this.obtener(id);
  }

  /** El diseñador confirma que una parte heredada de la preparación anterior sigue siendo correcta tal como está. */
  async verificarParte(id: string, parteId: string, actor: ActorCambio) {
    const preparacion = await this.cargar(id);
    if (preparacion.formato !== 'PARTES') throw new ConflictException('Este intento usa fichas por diseño.');
    this.exigirEstado(preparacion, [EstadoPreparacionProduccion.BORRADOR, EstadoPreparacionProduccion.OBSERVADA], 'editar');
    const parte = preparacion.partes.find((item) => item.id === parteId);
    if (!parte) throw new NotFoundException('La parte no pertenece a esta preparación.');
    if (parte.pendienteVerificacion) {
      await this.auditoria.transaccion(preparacion.pedidoId, actor, (tx) =>
        tx.preparacionParte.update({ where: { id: parteId }, data: { pendienteVerificacion: false } }),
      );
    }
    return this.obtener(id);
  }

  async enlacePreviewParte(id: string, parteId: string) {
    const preparacion = await this.cargar(id);
    const parte = preparacion.partes.find((item) => item.id === parteId);
    if (!parte?.imagenPreviewUrl) throw new NotFoundException('La parte no tiene vista previa.');
    return this.archivos.firmar(parte.imagenPreviewUrl);
  }

  async guardarEnlaces(id: string, dto: GuardarEnlacesPreparacionDto, actor: ActorCambio) {
    const { pedidoId } = await this.cargar(id);
    const enlaces = {
      enlaceCorel: dto.enlaceCorel === undefined ? undefined : validarEnlace(dto.enlaceCorel, 'CorelDRAW'),
      enlaceZipTiff: dto.enlaceZipTiff === undefined ? undefined : validarEnlace(dto.enlaceZipTiff, 'ZIP con TIFF'),
    };
    await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const vigente = await tx.preparacionProduccion.findUnique({
        where: { id },
        select: { estado: true, pedido: { select: { estado: true } } },
      });
      if (!vigente) throw new NotFoundException('Preparación no encontrada.');
      this.exigirEstado(vigente, [EstadoPreparacionProduccion.BORRADOR, EstadoPreparacionProduccion.OBSERVADA], 'editar los enlaces de');
      if (vigente.pedido.estado !== 'EN_DISENO') {
        throw new ConflictException('Solo puedes editar los enlaces mientras el pedido está en Diseño.');
      }
      await tx.preparacionProduccion.update({ where: { id }, data: enlaces });
    });
    return this.obtener(id);
  }

  /** La confirmación general del diseñador (`confirmaRevisionPartes`) da por revisadas todas las partes heredadas pendientes. */
  async enviarRevision(id: string, actor: ActorCambio, confirmaRevisionPartes = false) {
    const preparacion = await this.cargar(id);
    const pendientes = preparacion.formato === 'PARTES' ? preparacion.partes.filter((parte) => parte.pendienteVerificacion).length : 0;
    if (preparacion.formato === 'PARTES') {
      const telas = await this.telasPedido(await this.cargarFuentes(preparacion));
      if (!telas.length || telas.some((tela) => !preparacion.partes.some((parte) => parte.tipo === 'TELA' && parte.telaValorId === tela.id))) throw new BadRequestException('Falta al menos una parte por cada tela del pedido.');
      if (preparacion.partes.some((parte) => !parte.imagenPreviewUrl)) throw new BadRequestException('Cada parte necesita una vista previa para revisión.');
      if (pendientes > 0 && !confirmaRevisionPartes) {
        throw new BadRequestException(`Confirme que revisó ${pendientes === 1 ? 'la parte heredada' : `las ${pendientes} partes heredadas`} de la preparación anterior antes de enviar a revisión.`);
      }
      const obsoletas = preparacion.partes.filter((parte) => parte.tipo === 'TELA' && !telas.some((tela) => tela.id === parte.telaValorId));
      if (obsoletas.length > 0) {
        throw new BadRequestException(`La parte ${obsoletas[0].numero} usa una tela que ya no está en el pedido; corríjala antes de enviar a revisión.`);
      }
      await this.exigirBanderolasCompletas(preparacion);
    }
    this.exigirEstado(preparacion, [EstadoPreparacionProduccion.BORRADOR, EstadoPreparacionProduccion.OBSERVADA], 'enviar a revisión');
    if (!preparacion.enlaceCorel) throw new BadRequestException('Registra el enlace de CorelDRAW antes de enviar a revisión.');
    await this.auditoria.transaccion(preparacion.pedidoId, actor, async (tx) => {
      if (pendientes > 0) await tx.preparacionParte.updateMany({ where: { preparacionProduccionId: id, pendienteVerificacion: true }, data: { pendienteVerificacion: false } });
      await tx.preparacionProduccion.update({
        where: { id },
        data: { estado: EstadoPreparacionProduccion.PARA_REVISION, enviadoPorId: actor.usuarioId, enviadoEn: new Date() },
      });
      const pedido = await tx.pedido.findUnique({ where: { id: preparacion.pedidoId }, select: { codigo: true } });
      await this.notificaciones.notificar(tx, {
        pedidoId: preparacion.pedidoId,
        tipo: TipoNotificacion.PREPARACION_PARA_REVISION,
        mensaje: `La preparación ${preparacion.numero} del pedido ${pedido.codigo} espera revisión.`,
        entidad: 'PreparacionProduccion',
        entidadId: id,
        autorId: actor.usuarioId,
      });
    });
    return this.obtener(id);
  }

  async observar(id: string, comentario: string, actor: ActorCambio) {
    const preparacion = await this.cargar(id);
    this.exigirEstado(preparacion, [EstadoPreparacionProduccion.PARA_REVISION], 'observar');
    const texto = sanitizarTexto(comentario)?.trim();
    if (!texto) throw new BadRequestException('Observar exige un comentario.');
    await this.auditoria.transaccion(preparacion.pedidoId, actor, async (tx) => {
      await tx.preparacionProduccion.update({
        where: { id },
        data: { estado: EstadoPreparacionProduccion.OBSERVADA, revisadoPorId: actor.usuarioId, revisadoEn: new Date(), comentarioRevision: texto },
      });
      const pedido = await tx.pedido.findUnique({ where: { id: preparacion.pedidoId }, select: { codigo: true } });
      await this.notificaciones.notificar(tx, {
        pedidoId: preparacion.pedidoId,
        tipo: TipoNotificacion.PREPARACION_OBSERVADA,
        mensaje: `La preparación ${preparacion.numero} del pedido ${pedido.codigo} fue observada: ${texto}`,
        entidad: 'PreparacionProduccion',
        entidadId: id,
        autorId: actor.usuarioId,
      });
    });
    return this.obtener(id);
  }

  async aprobar(id: string, comentario: string | undefined, actor: ActorCambio) {
    const preparacion = await this.cargar(id);
    this.exigirEstado(preparacion, [EstadoPreparacionProduccion.PARA_REVISION], 'aprobar');
    if (preparacion.formato === 'PARTES') await this.exigirBanderolasCompletas(preparacion);
    await this.auditoria.transaccion(preparacion.pedidoId, actor, async (tx) => {
      await tx.preparacionProduccion.update({
        where: { id },
        data: {
          estado: EstadoPreparacionProduccion.APROBADA,
          revisadoPorId: actor.usuarioId,
          revisadoEn: new Date(),
          comentarioRevision: sanitizarTexto(comentario)?.trim() || null,
        },
      });
      const pedido = await tx.pedido.findUnique({ where: { id: preparacion.pedidoId }, select: { codigo: true } });
      await this.notificaciones.notificar(tx, {
        pedidoId: preparacion.pedidoId,
        tipo: TipoNotificacion.PREPARACION_APROBADA,
        mensaje: `Recepción aprobó la preparación del pedido ${pedido.codigo}. Ya puedes revisarlo y enviarlo a cola de producción.`,
        entidad: 'PreparacionProduccion',
        entidadId: id,
        autorId: actor.usuarioId,
      });
    });
    return this.obtener(id);
  }
}
