import { normalizarCorte, validarCorteIndividual } from "./corte-individual";
import { eliminarDatosPrendas } from '../eliminar-datos-prendas';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EstadoProforma, Genero, Prisma, TipoDocumentoComercial, TipoPrenda } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { productoDelGrupo } from '../producto-del-grupo';
import { CargaMasivaFilaDto } from './dto/carga-masiva.dto';
import { CreatePrendaDto } from './dto/create-prenda.dto';
import { UpdatePrendaDto } from './dto/update-prenda.dto';
import { valorBaseExcepcion } from '../excepciones/valor-base-excepcion';
import { CODIGO_ATRIBUTO_CORTE } from '../../../core/utils/reglas-comerciales';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { cantidadesDePedido } from './cantidades-prendas';
import { FuenteResumen, ListaAceptada, resumenDeListaAceptada } from './resumen-aceptado';
import { advertenciasDeRegalo, incumplimientosDeRegalo, totalDeRegalos } from '../../1-nucleo-comercial/regalos/reglas-regalo';
import { cargarResumenRegalo } from '../../1-nucleo-comercial/regalos/resumen-regalo';

const detalle = Prisma.validator<Prisma.PrendaInclude>()({
  participante: true,
  grupo: { include: { tipoProducto: true } },
  talla: true,
  tallaShort: true,
  diseno: true,
  excepciones: { include: { atributo: true, valor: true } },
  personalizaciones: { include: { ubicacion: true } },
});

@Injectable()
export class PrendasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async grupoExistente(grupoId: string) {
    const grupo = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
      include: { tipoProducto: true },
    });
    if (!grupo) throw new NotFoundException('Grupo no encontrado.');
    return grupo;
  }

  private async validarDiseno(
    pedidoId: string,
    tipoProductoId: string,
    esArquero: boolean,
    disenoId?: string | null,
    db: Pick<Prisma.TransactionClient, 'diseno'> = this.prisma,
  ) {
    if (!disenoId) return;
    const diseno = await db.diseno.findFirst({
      where: {
        id: disenoId,
        pedidoId,
        activo: true,
        tipoJugador: esArquero ? 'ARQUERO' : 'JUGADOR',
        productosPermitidos: { some: { tipoProductoId } },
      },
      select: { id: true },
    });
    if (!diseno) throw new BadRequestException('El diseño no es compatible con el pedido, producto o condición de arquero.');
  }

  private traducirError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') throw new ConflictException('Número o dato único duplicado en el grupo.');
      if (error.code === 'P2003') throw new BadRequestException('Participante, talla o diseño incompatible.');
    }
    throw error;
  }

  async crear(dto: CreatePrendaDto, actor: ActorCambio) {
    const grupo = await this.grupoExistente(dto.grupoId);
    const participante = await this.prisma.participante.findFirst({
      where: { id: dto.participanteId, grupoId: dto.grupoId },
      select: { id: true },
    });
    if (!participante) throw new BadRequestException('El participante no pertenece al grupo.');
    const tipoProductoId = productoDelGrupo(grupo, dto.tipoProductoId);
    await this.validarDiseno(grupo.pedidoId, tipoProductoId, dto.esArquero ?? false, dto.disenoId);
    try {
      return await this.auditoria.transaccion(grupo.pedidoId, actor, async (tx) => {
        await validarCorteIndividual(tx, grupo.corteValorId, dto.corteValorId);
        return tx.prenda.create({
          data: {
            grupoId: dto.grupoId,
            participanteId: dto.participanteId,
            tipoProductoId,
            politicaNumeracion: grupo.politicaNumeracion,
            tallaId: dto.tallaId ?? null,
            tallaShortId: dto.tallaShortId ?? null,
            disenoId: dto.disenoId ?? null,
            ...(dto.corteValorId != null ? { corteValorId: dto.corteValorId } : {}),
            nombreEnPrenda: sanitizarTexto(dto.nombreEnPrenda),
            numero: sanitizarTexto(dto.numero),
            genero: dto.genero ?? Genero.SIN_ESPECIFICAR,
            tipoPrenda: dto.tipoPrenda ?? TipoPrenda.VENTA,
            esArquero: dto.esArquero ?? false,
            observaciones: sanitizarTexto(dto.observaciones)?.trim() || null,
          },
          include: detalle,
        });
      });
    } catch (error) { this.traducirError(error); }
  }

  async obtener(id: string) {
    const prenda = await this.prisma.prenda.findUnique({ where: { id }, include: detalle });
    if (!prenda) throw new NotFoundException('Prenda no encontrada.');
    return prenda;
  }

  async actualizar(id: string, dto: UpdatePrendaDto, actor: ActorCambio) {
    const prenda = await this.obtener(id);
    try {
      return await this.auditoria.transaccion(prenda.grupo.pedidoId, actor, async (tx) => {
        const actual = await tx.prenda.findUnique({ where: { id }, include: detalle });
        if (!actual) throw new NotFoundException('Prenda no encontrada.');
        const tipoProductoId = dto.tipoProductoId === undefined
          ? actual.tipoProductoId
          : productoDelGrupo(actual.grupo, dto.tipoProductoId);
        const cambioProducto = tipoProductoId !== actual.tipoProductoId;
        const disenoId = dto.disenoId === undefined && !cambioProducto ? actual.disenoId : dto.disenoId ?? null;
        if (cambioProducto) {
          const producto = await tx.tipoProducto.findFirst({
            where: { id: tipoProductoId, activo: true },
            select: { cantidadShorts: true },
          });
          if (!producto) throw new BadRequestException('El nuevo producto debe estar activo.');
          if (!producto.cantidadShorts && dto.tallaShortId) {
            throw new BadRequestException('El nuevo producto no incluye short.');
          }

          const ubicaciones = actual.personalizaciones.map((personalizacion) => personalizacion.ubicacionId);
          if (ubicaciones.length && await tx.ubicacionTipoProducto.count({
            where: { tipoProductoId, ubicacionId: { in: ubicaciones } },
          }) !== ubicaciones.length) {
            throw new BadRequestException('Quita las personalizaciones con ubicaciones que no existen en el nuevo producto antes de cambiarlo.');
          }

          if (disenoId !== actual.disenoId) {
            for (const excepcion of actual.excepciones) {
              if (excepcion.atributo.codigo === CODIGO_ATRIBUTO_CORTE) continue;
              const base = disenoId && await valorBaseExcepcion(tx, { grupoId: actual.grupoId, disenoId }, excepcion.atributoId);
              if (!base || base === excepcion.valorAtributoId) {
                throw new BadRequestException('Revisa las excepciones de la prenda antes de cambiar a ese producto y diseño.');
              }
            }
          }
        }
        await this.validarDiseno(actual.grupo.pedidoId, tipoProductoId, dto.esArquero ?? actual.esArquero, disenoId, tx);
        await validarCorteIndividual(tx, actual.grupo.corteValorId, dto.corteValorId);
        return tx.prenda.update({
          where: { id },
          data: {
            ...(dto.corteValorId != null ? { corteValorId: dto.corteValorId } : {}),
            ...(cambioProducto ? { tipoProductoId } : {}),
            ...(cambioProducto || dto.tallaId !== undefined ? { tallaId: dto.tallaId ?? null } : {}),
            ...(cambioProducto || dto.tallaShortId !== undefined ? { tallaShortId: dto.tallaShortId ?? null } : {}),
            ...(cambioProducto || dto.disenoId !== undefined ? { disenoId } : {}),
            ...(dto.nombreEnPrenda !== undefined ? { nombreEnPrenda: sanitizarTexto(dto.nombreEnPrenda) } : {}),
            ...(dto.numero !== undefined ? { numero: sanitizarTexto(dto.numero) } : {}),
            ...(dto.genero !== undefined ? { genero: dto.genero } : {}),
            ...(dto.tipoPrenda !== undefined ? { tipoPrenda: dto.tipoPrenda } : {}),
            ...(dto.esArquero !== undefined ? { esArquero: dto.esArquero } : {}),
            ...(dto.observaciones !== undefined ? { observaciones: sanitizarTexto(dto.observaciones)?.trim() || null } : {}),
          },
          include: detalle,
        });
      });
    } catch (error) { this.traducirError(error); }
  }

  async eliminar(id: string, actor: ActorCambio) {
    const prenda = await this.obtener(id);
    await this.auditoria.transaccion(prenda.grupo.pedidoId, actor, async (tx) => {
      await eliminarDatosPrendas(tx, { id });
      await tx.prenda.delete({ where: { id } });
    });
    return { id, eliminado: true };
  }

  async cargaMasiva(grupoId: string, filas: CargaMasivaFilaDto[], actor: ActorCambio) {
    if (!filas.length) throw new BadRequestException('La carga necesita al menos una fila.');
    const grupo = await this.grupoExistente(grupoId);
    const mixto = Boolean(grupo.productosPermitidosIds?.length);
    const productos = mixto ? await this.prisma.tipoProducto.findMany({
      where: { id: { in: grupo.productosPermitidosIds }, activo: true },
      select: { id: true, codigo: true, nombre: true },
    }) : [];
    const tallas = await this.prisma.tallaCatalogo.findMany({
      where: { tipoProductoId: mixto ? { in: grupo.productosPermitidosIds } : grupo.tipoProductoId, activo: true },
      select: { id: true, codigo: true, tipoProductoId: true },
    });
    const llaveTalla = (tipo: string, codigo: string) => `${tipo}:${codigo.trim().toUpperCase()}`;
    const tallaPorCodigo = new Map(tallas.map((t) => [llaveTalla(t.tipoProductoId ?? grupo.tipoProductoId, t.codigo), t.id]));
    const cortes = grupo.corteValorId === null ? await this.prisma.valorAtributo.findMany({
      where: { activo: true, atributo: { codigo: 'CORTE', activo: true } },
      select: { id: true, codigo: true, etiqueta: true },
    }) : [];
    const filaConCorte = (valor: string) => cortes.find((corte) =>
      [corte.codigo, corte.etiqueta].some((nombre) => normalizarCorte(nombre) === normalizarCorte(valor)),
    )?.id;
    const filasPreparadas: Array<{ fila: CargaMasivaFilaDto; tipoProductoId: string; tallaId: string | null; tallaShortId: string | null; corteValorId?: string }> = [];
    for (const [indice, fila] of filas.entries()) {
      if (!sanitizarTexto(fila.nombre)?.trim()) throw new BadRequestException(`Fila ${indice + 1}: falta el nombre.`);
      const etiqueta = normalizarCorte(fila.producto ?? '');
      const candidatos = productos.filter((producto) =>
        [producto.codigo, producto.nombre].some((valor) => normalizarCorte(valor) === etiqueta),
      );
      if (mixto && candidatos.length !== 1) {
        throw new BadRequestException(`Fila ${indice + 1}: indica el código o nombre de un producto permitido.`);
      }
      if (!mixto && etiqueta && ![grupo.tipoProducto.codigo, grupo.tipoProducto.nombre].some((valor) => normalizarCorte(valor) === etiqueta)) {
        throw new BadRequestException(`Fila ${indice + 1}: el producto no coincide con el grupo.`);
      }
      const tipoProductoId = candidatos[0]?.id ?? grupo.tipoProductoId;
      const tallaId = fila.talla ? tallaPorCodigo.get(llaveTalla(tipoProductoId, fila.talla)) : undefined;
      const tallaShortId = fila.tallaShort ? tallaPorCodigo.get(llaveTalla(tipoProductoId, fila.tallaShort)) : undefined;
      if (fila.talla && !tallaId) throw new BadRequestException(`Fila ${indice + 1}: talla no válida para el producto.`);
      if (fila.tallaShort && !tallaShortId) throw new BadRequestException(`Fila ${indice + 1}: talla de short no válida para el producto.`);
      await this.validarDiseno(grupo.pedidoId, tipoProductoId, fila.esArquero ?? false, fila.disenoId);
      const corteValorId = grupo.corteValorId === null ? filaConCorte(fila.corte ?? '') : undefined;
      if (grupo.corteValorId === null && !corteValorId) {
        throw new BadRequestException(`Fila ${indice + 1}: indica un tipo de corte válido del catálogo.`);
      }
      filasPreparadas.push({ fila, tipoProductoId, tallaId: tallaId ?? null, tallaShortId: tallaShortId ?? null, corteValorId });
    }
    // Cada fila escribe un participante, una prenda y sus registros de auditoría; contra una base remota 50 filas superan
    // los 10 s de una transacción normal (error P2028 de Prisma). El tiempo máximo crece con el número de filas.
    const opciones = { maxWait: 10_000, timeout: Math.min(300_000, 30_000 + filasPreparadas.length * 2_000) };
    try {
      return await this.auditoria.transaccion(grupo.pedidoId, actor, async (tx) => {
        const grupoActual = await tx.grupo.findUnique({ where: { id: grupoId }, select: { corteValorId: true } });
        if (!grupoActual) throw new NotFoundException('Grupo no encontrado.');
        if ((grupoActual.corteValorId === null) !== (grupo.corteValorId === null)) {
          throw new ConflictException('El grupo cambió su modalidad de corte. Revisa la plantilla e intenta importar de nuevo.');
        }

        // Inserción por lotes: un INSERT de participantes, otro de prendas y otro de registros de auditoría, en vez de
        // varias consultas por fila. Los identificadores se generan aquí para enlazar cada prenda con su participante.
        const idsParticipante = filasPreparadas.map(() => randomUUID().replace(/-/g, ''));
        const idsPrenda = filasPreparadas.map(() => randomUUID().replace(/-/g, ''));
        const participantes = await tx.participante.createManyAndReturn({
          data: filasPreparadas.map(({ fila }, i) => ({
            id: idsParticipante[i],
            grupoId,
            nombrePersona: sanitizarTexto(fila.nombre)!.trim(),
          })),
        });
        const prendas = await tx.prenda.createManyAndReturn({
          data: filasPreparadas.map(({ fila, tipoProductoId, tallaId, tallaShortId, corteValorId }, i) => ({
            id: idsPrenda[i],
            grupoId,
            participanteId: idsParticipante[i],
            tipoProductoId,
            politicaNumeracion: grupo.politicaNumeracion,
            tallaId,
            tallaShortId,
            ...(corteValorId ? { corteValorId } : {}),
            disenoId: fila.disenoId ?? null,
            nombreEnPrenda: sanitizarTexto(fila.apodo),
            numero: sanitizarTexto(fila.numero),
            genero: fila.genero ?? Genero.SIN_ESPECIFICAR,
            tipoPrenda: fila.tipoPrenda ?? TipoPrenda.VENTA,
            esArquero: fila.esArquero ?? false,
            observaciones: sanitizarTexto(fila.observaciones)?.trim() || null,
          })),
        });
        const contexto = { pedidoId: grupo.pedidoId, actor };
        await this.auditoria.registrarCreaciones(tx, contexto, 'Participante', participantes);
        await this.auditoria.registrarCreaciones(tx, contexto, 'Prenda', prendas);
        return { grupoId, creados: idsParticipante.map((participanteId, i) => ({ participanteId, prendaId: idsPrenda[i] })) };
      }, undefined, opciones);
    } catch (error) { this.traducirError(error); }
  }

  async diagnosticoCierreLista(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id: pedidoId },
      select: {
        id: true, codigo: true,
        grupos: { include: { participantes: { include: { prendas: true } }, prendas: { include: { corteValor: { select: { activo: true } } } }, corteValor: { select: { activo: true } } } },
      },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    const alertasBloqueantes: Array<{ codigo: string; grupoId: string; participanteId?: string; prendaId?: string }> = [];
    if (!pedido.grupos.length) alertasBloqueantes.push({ codigo: 'SIN_GRUPOS', grupoId: '' });
    for (const grupo of pedido.grupos) {
      const prendasDeVenta = grupo.prendas.filter((prenda) => prenda.tipoPrenda === TipoPrenda.VENTA).length;
      if (prendasDeVenta !== grupo.cantidadContratada && !grupo.justificacionDiferenciaCantidad?.trim()) {
        alertasBloqueantes.push({ codigo: 'CANTIDAD_SIN_JUSTIFICAR', grupoId: grupo.id });
      }
      if (grupo.corteValorId !== null && !grupo.corteValor?.activo) alertasBloqueantes.push({ codigo: 'GRUPO_SIN_CORTE', grupoId: grupo.id });
      for (const participante of grupo.participantes) {
        if (!participante.prendas.length) alertasBloqueantes.push({ codigo: 'PARTICIPANTE_SIN_PRENDAS', grupoId: grupo.id, participanteId: participante.id });
      }
      for (const prenda of grupo.prendas) {
        if (grupo.corteValorId === null && !prenda.corteValor?.activo) {
          alertasBloqueantes.push({ codigo: 'PRENDA_SIN_CORTE', grupoId: grupo.id, prendaId: prenda.id });
        }
        if (!prenda.nombreEnPrenda?.trim() || !prenda.numero?.trim() || !prenda.tallaId || !prenda.disenoId) {
          alertasBloqueantes.push({ codigo: 'PRENDA_INCOMPLETA', grupoId: grupo.id, prendaId: prenda.id });
        }
      }
    }
    const regalo = await cargarResumenRegalo(this.prisma, pedidoId);
    const avisos: Array<{ codigo: string; mensaje: string }> = [];
    if (regalo) {
      for (const mensaje of advertenciasDeRegalo(regalo)) avisos.push({ codigo: 'REGALO_PENDIENTE', mensaje });
      for (const mensaje of incumplimientosDeRegalo(regalo)) avisos.push({ codigo: 'REGALO_INCUMPLE', mensaje });
    }
    return { pedidoId, pedidoCodigo: pedido.codigo, aptoParaCierre: alertasBloqueantes.length === 0, alertasBloqueantes, avisos };
  }

  async valoresEfectivos(id: string) {
    const prenda = await this.obtener(id);
    const base = prenda.disenoId
      ? await this.prisma.valorConfiguracionDiseno.findMany({
          where: { configuracionDiseno: { disenoId: prenda.disenoId } },
          include: { atributo: true, valor: true },
        })
      : [];
    const valores = new Map(base.map((valor) => [valor.atributoId, { atributo: valor.atributo, valor: valor.valor, fuente: 'DISENO' }]));
    const corteGrupo = await this.prisma.valorAtributo.findFirst({
      where: prenda.grupo.corteValorId === null
        ? { prendasComoCorte: { some: { id } } }
        : { gruposComoCorte: { some: { id: prenda.grupoId } } },
      include: { atributo: true },
    });
    if (corteGrupo) valores.set(corteGrupo.atributoId, { atributo: corteGrupo.atributo, valor: corteGrupo, fuente: prenda.grupo.corteValorId === null ? 'PRENDA' : 'GRUPO' });
    for (const excepcion of prenda.excepciones) {
      valores.set(excepcion.atributoId, { atributo: excepcion.atributo, valor: excepcion.valor, fuente: 'EXCEPCION' });
    }
    return { prendaId: id, valores: [...valores.values()] };
  }

  /**
   * Resumen para producción. Con una confirmación aceptada sale de la versión cerrada de la Lista sobre la que se aceptó, de modo
   * que no cambia con las prendas vivas; antes de la aceptación se calcula con las prendas en curso.
   */
  async resumenProduccion(pedidoId: string) {
    const aceptada = await this.prisma.proforma.findFirst({
      where: { pedidoId, tipo: TipoDocumentoComercial.CONFIRMACION, estado: EstadoProforma.FIRMADA },
      select: { versionBloqueLista: { select: { contenido: true } } },
    });
    if (aceptada) {
      const lista = (aceptada.versionBloqueLista.contenido ?? {}) as ListaAceptada;
      const codigos = [...new Set((lista.datos?.grupos ?? []).flatMap((grupo) =>
      grupo.participantes.flatMap((participante) => participante.prendas.map((prenda) => (prenda.producto ?? grupo.producto).codigo)),
    ))];
      const composiciones = await this.prisma.tipoProducto.findMany({
        where: { codigo: { in: codigos } },
        select: { codigo: true, cantidadCamisetas: true, cantidadShorts: true, cantidadParesMedias: true, cantidadFaldas: true },
      });
      const resumen = resumenDeListaAceptada(lista, composiciones);
      // La cinta y la banderola se acuerdan fuera de los bloques: pueden cambiar después de la aceptación.
      const acordados = (await this.prisma.regaloAcordado.findMany({ where: { pedidoId }, select: { tipo: true, cantidad: true } })).map(({ tipo, cantidad }) => ({ tipo, cantidad }));
      return { pedidoId, fuente: FuenteResumen.ACEPTADA, ...resumen, regalo: { ...resumen.regalo, acordados, totalAcordado: totalDeRegalos(acordados) } };
    }
    return { fuente: FuenteResumen.EN_CURSO, ...(await this.resumenEnCurso(pedidoId)) };
  }

  private async resumenEnCurso(pedidoId: string) {
    const [prendas, regalo, grupos] = await Promise.all([
      this.prisma.prenda.findMany({ where: { grupo: { pedidoId } }, include: { tipoProducto: true } }),
      cargarResumenRegalo(this.prisma, pedidoId),
      this.prisma.grupo.findMany({ where: { pedidoId }, select: { cantidadContratada: true } }),
    ]);
    if (!regalo) throw new NotFoundException('Pedido no encontrado.');
    return {
      pedidoId,
      totalPrendas: prendas.length,
      cantidades: cantidadesDePedido(grupos.map((grupo) => grupo.cantidadContratada), prendas),
      camisetas: prendas.reduce((s, p) => s + p.tipoProducto.cantidadCamisetas, 0),
      shorts: prendas.reduce((s, p) => s + p.tipoProducto.cantidadShorts, 0),
      paresMedias: prendas.reduce((s, p) => s + p.tipoProducto.cantidadParesMedias, 0),
      faldas: prendas.reduce((s, p) => s + p.tipoProducto.cantidadFaldas, 0),
      regalo: {
        productosDeVenta: regalo.productosDeVenta,
        maximo: regalo.maximo,
        totalAcordado: regalo.totalAcordado,
        acordados: regalo.acordados.map(({ tipo, cantidad }) => ({ tipo, cantidad })),
        camisetasRegistradas: regalo.camisetasRegistradas,
      },
    };
  }
}
