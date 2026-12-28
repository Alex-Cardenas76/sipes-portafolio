import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoPrenda } from '@prisma/client';
import { corteEfectivo } from '../../../core/utils/corte-efectivo';

const comparar = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/** Corte con el que se fabrica la prenda: el de su grupo o su excepción. Se congela en el cierre para que el documento no dependa del dato vivo. */
function corteDePrenda(
  excepciones: Array<{ atributo: { codigo: string }; valorAtributoId: string; valor: { codigo: string; etiqueta: string } }>,
  corteDelGrupo: { id: string; codigo: string; etiqueta: string } | null,
) {
  const corte = corteEfectivo(
    excepciones.map((excepcion) => ({
      atributoCodigo: excepcion.atributo.codigo,
      valorId: excepcion.valorAtributoId,
      valorCodigo: excepcion.valor.codigo,
      valorEtiqueta: excepcion.valor.etiqueta,
    })),
    corteDelGrupo,
  );
  return { corte: corte ? { id: corte.id ?? null, codigo: corte.codigo, etiqueta: corte.etiqueta } : null, corteEsExcepcion: corte?.esExcepcion ?? false };
}
const fecha = (valor: Date | null | undefined) => valor?.toISOString() ?? null;

/** BK1 llama estos lectores con el TransactionClient del cierre; BK2 no crea VersionBloque. */
@Injectable()
export class ContenidoSnapshotsService {
  async lista(tx: Prisma.TransactionClient, pedidoId: string) {
    const datosPedido = await tx.pedido.findUnique({
      where: { id: pedidoId },
      select: { id: true, codigo: true, telaValor: { select: { codigo: true, etiqueta: true } } },
    });
    if (!datosPedido) throw new NotFoundException('Pedido no encontrado.');
    const pedido = { id: datosPedido.id, codigo: datosPedido.codigo };
    const regalos = await tx.regaloAcordado.findMany({ where: { pedidoId }, select: { tipo: true, cantidad: true }, orderBy: { tipo: 'asc' } });
    const grupos = await tx.grupo.findMany({
      where: { pedidoId },
      include: {
        tipoProducto: true,
        corteValor: { select: { id: true, codigo: true, etiqueta: true } },
        _count: { select: { prendas: { where: { tipoPrenda: TipoPrenda.VENTA } } } },
        participantes: {
          include: {
            prendas: {
              include: {
                talla: true, tallaShort: true, diseno: true, tipoProducto: true,
                corteValor: { select: { id: true, codigo: true, etiqueta: true, activo: true } },
                excepciones: { include: { atributo: true, valor: true } },
                personalizaciones: { include: { ubicacion: true } },
              },
            },
          },
        },
      },
    });
    const sinCorte = grupos.find((grupo) => grupo.corteValorId === null &&
      grupo.participantes.some(({ prendas }) => prendas.some((prenda) => !prenda.corteValor?.activo)));
    if (sinCorte) throw new ConflictException(`Completa el corte de cada prenda en el grupo «${sinCorte.nombre}» antes de cerrar Lista.`);
    return {
      schemaVersion: '1.0', tipoBloque: 'LISTA', pedido,
      datos: {
        telaPedido: datosPedido.telaValor ? { codigo: datosPedido.telaValor.codigo, etiqueta: datosPedido.telaValor.etiqueta } : null,
        regalos: regalos.map((regalo) => ({ tipo: regalo.tipo, cantidad: regalo.cantidad })),
        grupos: grupos.sort((a, b) => comparar(a.id, b.id)).map((grupo) => ({
          id: grupo.id,
          nombre: grupo.nombre,
          producto: { id: grupo.tipoProducto.id, codigo: grupo.tipoProducto.codigo, nombre: grupo.tipoProducto.nombre },
          corte: grupo.corteValor ? { id: grupo.corteValor.id, codigo: grupo.corteValor.codigo, etiqueta: grupo.corteValor.etiqueta } : null,
          cortePorPrenda: grupo.corteValorId === null,
          variosProductos: (grupo.productosPermitidosIds?.length ?? 0) > 0,
          cantidadContratada: grupo.cantidadContratada,
          cantidadReal: grupo._count.prendas,
          justificacionDiferenciaCantidad: grupo.justificacionDiferenciaCantidad,
          politicaNumeracion: grupo.politicaNumeracion,
          participantes: grupo.participantes.sort((a, b) => comparar(a.id, b.id)).map((participante) => ({
            id: participante.id,
            nombrePersona: participante.nombrePersona,
            prendas: participante.prendas.sort((a, b) => comparar(a.id, b.id)).map((prenda) => ({
              id: prenda.id,
              producto: {
                id: prenda.tipoProducto.id,
                codigo: prenda.tipoProducto.codigo,
                nombre: prenda.tipoProducto.nombre,
              },
              nombreEnPrenda: prenda.nombreEnPrenda,
              numero: prenda.numero,
              genero: prenda.genero,
              tipoPrenda: prenda.tipoPrenda,
              esArquero: prenda.esArquero,
              ...(grupo.corteValorId === null
                ? corteDePrenda([], prenda.corteValor)
                : corteDePrenda(prenda.excepciones, grupo.corteValor)),
              observaciones: prenda.observaciones,
              talla: prenda.talla ? { id: prenda.talla.id, codigo: prenda.talla.codigo, etiqueta: prenda.talla.etiqueta } : null,
              tallaShort: prenda.tallaShort ? { id: prenda.tallaShort.id, codigo: prenda.tallaShort.codigo, etiqueta: prenda.tallaShort.etiqueta } : null,
              diseno: prenda.diseno ? { id: prenda.diseno.id, nombre: prenda.diseno.nombre, tipoJugador: prenda.diseno.tipoJugador } : null,
              excepciones: prenda.excepciones.sort((a, b) => comparar(a.atributo.codigo, b.atributo.codigo) || comparar(a.atributoId, b.atributoId)).map((excepcion) => ({
                atributoId: excepcion.atributoId,
                atributoCodigo: excepcion.atributo.codigo,
                atributoNombre: excepcion.atributo.nombre,
                valorId: excepcion.valorAtributoId,
                valorCodigo: excepcion.valor.codigo,
                valorEtiqueta: excepcion.valor.etiqueta,
                motivo: excepcion.motivo,
              })),
              personalizaciones: prenda.personalizaciones.sort((a, b) => comparar(a.ubicacion.codigo, b.ubicacion.codigo) || comparar(a.ubicacionId, b.ubicacionId)).map((personalizacion) => ({
                ubicacionId: personalizacion.ubicacionId,
                ubicacionCodigo: personalizacion.ubicacion.codigo,
                ubicacionNombre: personalizacion.ubicacion.nombre,
                contenido: personalizacion.contenido,
              })),
            })),
          })),
        })),
      },
    };
  }

  async diseno(tx: Prisma.TransactionClient, pedidoId: string) {
    const pedido = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { id: true, codigo: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    const disenos = await tx.diseno.findMany({
      where: { pedidoId, activo: true },
      include: {
        productosPermitidos: { include: { tipoProducto: true } },
        configuracion: { include: { valores: { include: { atributo: true, valor: true } } } },
        versionAprobada: { include: { colores: true } },
        versiones: { orderBy: { numero: 'desc' }, take: 1, select: { id: true } },
      },
    });
    const pendiente = disenos.find(({ versiones: [ultima], versionAprobadaId }) => ultima && ultima.id !== versionAprobadaId);
    if (pendiente) {
      throw new ConflictException(`Aprueba la última versión del diseño «${pendiente.nombre}» antes de cerrar el bloque.`);
    }
    return {
      schemaVersion: '1.0', tipoBloque: 'DISENO', pedido,
      datos: {
        disenos: disenos.sort((a, b) => comparar(a.id, b.id)).map((diseno) => ({
          id: diseno.id,
          nombre: diseno.nombre,
          tipoJugador: diseno.tipoJugador,
          productosPermitidos: diseno.productosPermitidos
            .sort((a, b) => comparar(a.tipoProducto.codigo, b.tipoProducto.codigo) || comparar(a.tipoProductoId, b.tipoProductoId))
            .map((relacion) => ({ id: relacion.tipoProducto.id, codigo: relacion.tipoProducto.codigo, nombre: relacion.tipoProducto.nombre })),
          versionAprobada: diseno.versionAprobada ? {
            id: diseno.versionAprobada.id,
            numero: diseno.versionAprobada.numero,
            imagenUrl: diseno.versionAprobada.imagenUrl,
            aprobadoEn: fecha(diseno.versionAprobada.aprobadoEn),
            canalAprobacion: diseno.versionAprobada.canalAprobacion,
          } : null,
          configuracion: (diseno.configuracion?.valores ?? [])
            .sort((a, b) => comparar(a.atributo.codigo, b.atributo.codigo) || comparar(a.atributoId, b.atributoId))
            .map((configuracion) => ({
              atributoId: configuracion.atributoId,
              atributoCodigo: configuracion.atributo.codigo,
              atributoNombre: configuracion.atributo.nombre,
              criticoProduccion: configuracion.atributo.criticoProduccion,
              valorId: configuracion.valorAtributoId,
              valorCodigo: configuracion.valor.codigo,
              valorEtiqueta: configuracion.valor.etiqueta,
            })),
          colores: (diseno.versionAprobada?.colores ?? [])
            .sort((a, b) => a.orden - b.orden || comparar(a.rol, b.rol) || comparar(a.colorPedidoId, b.colorPedidoId))
            .map((color) => ({
              colorId: color.colorPedidoId,
              nombre: color.nombreCongelado,
              codigoHex: color.codigoHexCongelado,
              cmyk: { c: color.cmykCCongelado, m: color.cmykMCongelado, y: color.cmykYCongelado, k: color.cmykKCongelado },
              referenciaFisica: color.referenciaFisicaCongelada,
              rol: color.rol,
              rolDetalle: color.rolDetalle,
              orden: color.orden,
            })),
        })),
      },
    };
  }
}
