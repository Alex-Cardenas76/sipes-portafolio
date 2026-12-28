import { BadRequestException, Injectable } from '@nestjs/common';
import { OrigenCambio, Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ListarRegistrosCambioDto } from './dto/listar-registros-cambio.dto';
import { OpcionesTransaccion, transaccionConPedidoBloqueado } from '../../../core/utils/transaccion-pedido';
import { diferenciasEntre, resumirFila, ValorJson } from './resumen-fila';

export type ActorCambio = { usuarioId: string; enlaceId?: undefined } | { enlaceId: string; usuarioId?: undefined };

export interface ContextoCambio {
  pedidoId: string;
  actor: ActorCambio;
  motivo?: string | null;
}

export interface RegistroCambioInput {
  pedidoId: string;
  entidad: string;
  entidadId: string;
  campo?: string | null;
  valorAnterior?: Prisma.InputJsonValue | null;
  valorNuevo?: Prisma.InputJsonValue | null;
  motivo?: string | null;
  origen: OrigenCambio;
  autorUsuarioId?: string | null;
  autorEnlaceId?: string | null;
}

function jsonONulo(valor: Prisma.InputJsonValue | null | undefined) {
  return valor === null || valor === undefined ? Prisma.DbNull : valor;
}

function delegadoDe(entidad: string): string {
  return entidad.charAt(0).toLowerCase() + entidad.slice(1);
}

const MODELOS_AUDITADOS = new Map<string, string>(
  [
    'Grupo',
    'Participante',
    'Prenda',
    'ExcepcionPrenda',
    'Personalizacion',
    'Diseno',
    'DisenoVersion',
    'ColorPedido',
    'DisenoVersionColor',
    'EnlaceClientePedido',
    'DocumentoFuentePedido',
    'Pedido',
    'Proforma',
    'ProformaItem',
    'Pago',
    'DatosEntrega',
    'EntregaRegalo',
    'RegaloAcordado',
    'PreparacionProduccion',
    'PreparacionProduccionDetalle',
    'PreparacionParte',
    'ControlProduccion',
    'NestingParte',
    'SolicitudCambio',
  ].map((entidad) => [delegadoDe(entidad), entidad]),
);

type Delegado = Record<string, (...argumentos: unknown[]) => Promise<unknown>>;

@Injectable()
export class AuditoriaService {
  constructor(private readonly prisma: PrismaService) {}

  private exigirActorCoherente(data: RegistroCambioInput): void {
    const tieneUsuario = Boolean(data.autorUsuarioId);
    const tieneEnlace = Boolean(data.autorEnlaceId);
    const coherente =
      (data.origen === OrigenCambio.USUARIO && tieneUsuario && !tieneEnlace) ||
      (data.origen === OrigenCambio.CLIENTE_ENLACE && !tieneUsuario && tieneEnlace) ||
      (data.origen === OrigenCambio.SISTEMA && !tieneUsuario && !tieneEnlace);
    if (!coherente) {
      throw new BadRequestException(
        'El origen del cambio debe coincidir con su actor: USUARIO con usuario, CLIENTE_ENLACE con enlace, SISTEMA sin actor.',
      );
    }
  }

  private datosDeActor(actor: ActorCambio) {
    return actor.enlaceId
      ? { origen: OrigenCambio.CLIENTE_ENLACE, autorUsuarioId: null, autorEnlaceId: actor.enlaceId }
      : { origen: OrigenCambio.USUARIO, autorUsuarioId: actor.usuarioId ?? null, autorEnlaceId: null };
  }

  private entradaDe(
    contexto: ContextoCambio,
    entidad: string,
    entidadId: string,
    campo: string | null,
    anterior: ValorJson | Prisma.InputJsonObject | null,
    nuevo: ValorJson | Prisma.InputJsonObject | null,
  ): RegistroCambioInput {
    return {
      pedidoId: contexto.pedidoId,
      entidad,
      entidadId,
      campo,
      valorAnterior: anterior,
      valorNuevo: nuevo,
      motivo: contexto.motivo ?? null,
      ...this.datosDeActor(contexto.actor),
    };
  }

  private datosDeRegistro(entrada: RegistroCambioInput) {
    return {
      pedidoId: entrada.pedidoId,
      entidad: entrada.entidad,
      entidadId: entrada.entidadId,
      campo: entrada.campo ?? null,
      valorAnterior: jsonONulo(entrada.valorAnterior),
      valorNuevo: jsonONulo(entrada.valorNuevo),
      motivo: entrada.motivo?.trim() || null,
      origen: entrada.origen,
      autorUsuarioId: entrada.autorUsuarioId ?? null,
      autorEnlaceId: entrada.autorEnlaceId ?? null,
    };
  }

  private async escribir(entradas: RegistroCambioInput[], tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma;
    for (const entrada of entradas) {
      this.exigirActorCoherente(entrada);
      await db.registroCambio.create({ data: this.datosDeRegistro(entrada) });
    }
  }

  /** Escribe todas las entradas en una sola consulta (para cargas masivas); el contenido es el mismo que con `escribir`. */
  private async escribirLote(entradas: RegistroCambioInput[], tx?: Prisma.TransactionClient): Promise<void> {
    if (!entradas.length) return;
    const db = tx ?? this.prisma;
    for (const entrada of entradas) this.exigirActorCoherente(entrada);
    await db.registroCambio.createMany({ data: entradas.map((entrada) => this.datosDeRegistro(entrada)) });
  }

  registrar(data: RegistroCambioInput, tx?: Prisma.TransactionClient): Promise<void> {
    return this.escribir([data], tx);
  }

  registrarCampo(
    tx: Prisma.TransactionClient,
    contexto: ContextoCambio,
    entidad: string,
    entidadId: string,
    campo: string,
    anterior: ValorJson,
    nuevo: ValorJson,
  ): Promise<void> {
    return this.escribir([this.entradaDe(contexto, entidad, entidadId, campo, anterior, nuevo)], tx);
  }

  registrarCreacion(tx: Prisma.TransactionClient, contexto: ContextoCambio, entidad: string, fila: { id: string }) {
    return this.escribir([this.entradaDe(contexto, entidad, fila.id, null, null, resumirFila(fila))], tx);
  }

  /** Registra la creación de varias filas de una misma entidad con una sola escritura. */
  registrarCreaciones(tx: Prisma.TransactionClient, contexto: ContextoCambio, entidad: string, filas: Array<{ id: string }>) {
    return this.escribirLote(
      filas.map((fila) => this.entradaDe(contexto, entidad, fila.id, null, null, resumirFila(fila))),
      tx,
    );
  }

  registrarEliminacion(tx: Prisma.TransactionClient, contexto: ContextoCambio, entidad: string, fila: { id: string }) {
    return this.escribir([this.entradaDe(contexto, entidad, fila.id, null, resumirFila(fila), null)], tx);
  }

  registrarActualizacion(
    tx: Prisma.TransactionClient,
    contexto: ContextoCambio,
    entidad: string,
    entidadId: string,
    antes: object | null,
    despues: object | null,
  ) {
    const entradas = diferenciasEntre(antes, despues).map((diferencia) =>
      this.entradaDe(contexto, entidad, entidadId, diferencia.campo, diferencia.anterior, diferencia.nuevo),
    );
    return this.escribir(entradas, tx);
  }

  private async leerFila(tx: Prisma.TransactionClient, entidad: string, id: string): Promise<object | null> {
    const delegado = (tx as unknown as Record<string, { findUnique: (args: object) => Promise<object | null> }>)[
      delegadoDe(entidad)
    ];
    return delegado.findUnique({ where: { id } });
  }

  async crear<T extends { id: string }>(
    tx: Prisma.TransactionClient,
    contexto: ContextoCambio,
    entidad: string,
    operacion: () => Promise<T>,
  ): Promise<T> {
    const creada = await operacion();
    await this.registrarCreacion(tx, contexto, entidad, creada);
    return creada;
  }

  async actualizar<T>(
    tx: Prisma.TransactionClient,
    contexto: ContextoCambio,
    entidad: string,
    id: string,
    operacion: () => Promise<T>,
  ): Promise<T> {
    const antes = await this.leerFila(tx, entidad, id);
    const resultado = await operacion();
    const despues = await this.leerFila(tx, entidad, id);
    await this.registrarActualizacion(tx, contexto, entidad, id, antes, despues);
    return resultado;
  }

  async eliminar<T>(
    tx: Prisma.TransactionClient,
    contexto: ContextoCambio,
    entidad: string,
    id: string,
    operacion: () => Promise<T>,
  ): Promise<T> {
    const antes = await this.leerFila(tx, entidad, id);
    const resultado = await operacion();
    if (antes) await this.registrarEliminacion(tx, contexto, entidad, antes as { id: string });
    return resultado;
  }

  auditar(tx: Prisma.TransactionClient, contexto: ContextoCambio): Prisma.TransactionClient {
    return new Proxy(tx, {
      get: (objetivo, propiedad) => {
        const valor = Reflect.get(objetivo, propiedad, objetivo);
        const entidad = typeof propiedad === 'string' ? MODELOS_AUDITADOS.get(propiedad) : undefined;
        if (!entidad) return typeof valor === 'function' ? valor.bind(objetivo) : valor;
        return this.delegadoAuditado(tx, valor as Delegado, entidad, contexto);
      },
    });
  }

  private delegadoAuditado(tx: Prisma.TransactionClient, delegado: Delegado, entidad: string, contexto: ContextoCambio) {
    return new Proxy(delegado, {
      get: (objetivo, metodo) => {
        const leer = async (id: string) => (await objetivo.findUnique({ where: { id } })) as object | null;
        const original = Reflect.get(objetivo, metodo, objetivo);
        if (typeof original !== 'function') return original;

        if (metodo === 'create') {
          return async (argumentos: object) => {
            const creada = await original.call(objetivo, argumentos);
            await this.registrarCreacion(tx, contexto, entidad, creada);
            return creada;
          };
        }
        if (metodo === 'update') {
          return async (argumentos: { where?: { id?: unknown } }) => {
            const id = argumentos?.where?.id;
            if (typeof id !== 'string') return original.call(objetivo, argumentos);
            const antes = await leer(id);
            const resultado = await original.call(objetivo, argumentos);
            const despues = await leer(id);
            await this.registrarActualizacion(tx, contexto, entidad, id, antes, despues);
            return resultado;
          };
        }
        if (metodo === 'delete') {
          return async (argumentos: { where?: { id?: unknown } }) => {
            const id = argumentos?.where?.id;
            const antes = typeof id === 'string' ? await leer(id) : null;
            const resultado = await original.call(objetivo, argumentos);
            if (antes) await this.registrarEliminacion(tx, contexto, entidad, antes as { id: string });
            return resultado;
          };
        }
        return original.bind(objetivo);
      },
    });
  }

  transaccion<T>(
    pedidoId: string,
    actor: ActorCambio,
    operar: (tx: Prisma.TransactionClient) => Promise<T>,
    motivo?: string | null,
    opciones: OpcionesTransaccion = {},
  ): Promise<T> {
    return transaccionConPedidoBloqueado(
      this.prisma,
      pedidoId,
      (tx) => operar(this.auditar(tx, { pedidoId, actor, motivo })),
      opciones,
    );
  }

  async listar(query: ListarRegistrosCambioDto) {
    const where: Prisma.RegistroCambioWhereInput = {
      ...(query.pedidoId ? { pedidoId: query.pedidoId } : {}),
      ...(query.entidad ? { entidad: query.entidad } : {}),
      ...(query.entidadId ? { entidadId: query.entidadId } : {}),
      ...(query.origen ? { origen: query.origen } : {}),
      ...(query.autorUsuarioId ? { autorUsuarioId: query.autorUsuarioId } : {}),
      ...(query.campo ? { campo: query.campo } : {}),
    };

    return this.prisma.registroCambio.findMany({
      where,
      orderBy: { creadoEn: 'desc' },
      take: query.limit ?? 100,
      include: { autorUsuario: { select: { id: true, nombre: true } } },
    });
  }
}
