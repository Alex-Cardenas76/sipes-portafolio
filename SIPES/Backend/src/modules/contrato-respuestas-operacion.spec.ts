import 'reflect-metadata';
import { CanalAprobacion, EstadoDisenoVersion, Genero, PoliticaNumeracion, RolColorDiseno, TipoDocumentoFuente, TipoJugador, TipoPrenda } from '@prisma/client';
import { ColorPedidoRespuesta, DiagnosticoCierreDisenoRespuesta, DisenoRespuesta, EliminacionColorVersionRespuesta, EnlaceImagenDisenoRespuesta, VersionDisenoRespuesta } from './3-diseno/diseno/dto/diseno.respuesta';
import { EliminacionGrupoRespuesta, GrupoRespuesta } from './2-operacion-prendas/grupos/dto/grupo.respuesta';
import { EliminacionParticipanteRespuesta, ParticipanteDetalleRespuesta, ParticipanteRespuesta } from './2-operacion-prendas/participantes/dto/participante.respuesta';
import { CargaMasivaPrendasRespuesta, DiagnosticoCierreListaRespuesta, EliminacionPrendaRespuesta, PrendaDetalleRespuesta, ResumenProduccionRespuesta, ValoresEfectivosPrendaRespuesta } from './2-operacion-prendas/prendas/dto/prenda.respuesta';
import { EliminacionExcepcionRespuesta, ExcepcionPrendaRespuesta } from './2-operacion-prendas/excepciones/dto/excepcion.respuesta';
import { EliminacionPersonalizacionRespuesta, PersonalizacionRespuesta } from './2-operacion-prendas/personalizaciones/dto/personalizacion.respuesta';
import { DescargaDocumentoFuenteRespuesta, DocumentoFuenteRespuesta } from './2-operacion-prendas/documentos-fuente/dto/documento-fuente.respuesta';
import { ConfirmacionListaPortalRespuesta, EliminacionPortalRespuesta, EnlaceClienteCreadoRespuesta, ExcepcionPortalRespuesta, ImagenMockupPortalRespuesta, ListaPortalClienteRespuesta, ParticipantePortalRespuesta, PersonalizacionPortalRespuesta, PrendaPortalRespuesta, RevocacionEnlaceClienteRespuesta } from './2-operacion-prendas/enlace-cliente/dto/enlace-cliente.respuesta';

const ahora = new Date('2026-10-23T14:00:00.000Z');

function documentadas(clase: Function): string[] {
  const propiedades: string[] = Reflect.getMetadata('swagger/apiModelPropertiesArray', clase.prototype) ?? [];
  return propiedades.map((propiedad) => propiedad.replace(/^:/, '')).sort();
}

function esperarContrato(clase: Function, resultado: object) {
  expect(Object.keys(resultado).sort()).toEqual(documentadas(clase));
}

const excepcion = {
  id: 'exc_1', prendaId: 'pre_1', atributoId: 'atr_1', valorAtributoId: 'val_1', motivo: 'Tela distinta', creadoEn: ahora,
  atributo: { codigo: 'TELA', nombre: 'Tela' }, valor: { codigo: 'DRY', etiqueta: 'Dry Fit' },
};
const personalizacion = {
  id: 'per_1', prendaId: 'pre_1', ubicacionId: 'ubi_1', contenido: 'SIPES', creadoEn: ahora,
  ubicacion: { codigo: 'PECHO', nombre: 'Pecho' },
};
const prenda = {
  id: 'pre_1', participanteId: 'par_1', grupoId: 'gru_1', tipoProductoId: 'tip_1', tallaId: 'tal_1', tallaShortId: null,
  disenoId: 'dis_1', nombreEnPrenda: 'JUAN', numero: '10', genero: 'NINO' as Genero, tipoPrenda: 'VENTA' as TipoPrenda,
  esArquero: false, politicaNumeracion: 'UNICA_EN_GRUPO' as PoliticaNumeracion, observaciones: 'Talla modificada', creadoEn: ahora,
  talla: { codigo: 'M', etiqueta: 'Mediana' }, tallaShort: null,
  diseno: { nombre: 'Principal', tipoJugador: 'JUGADOR' as TipoJugador, activo: true },
  excepciones: [excepcion], personalizaciones: [personalizacion],
};
const participante = { id: 'par_1', grupoId: 'gru_1', nombrePersona: 'Juan', creadoEn: ahora, prendas: [prenda] };
const tipoProducto = { codigo: 'CAMISETA', nombre: 'Camiseta', activo: true, cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };
const grupo = {
  id: 'gru_1', pedidoId: 'ped_1', nombre: 'Principal', tipoProductoId: 'tip_1', cantidadContratada: 1,
  politicaNumeracion: 'UNICA_EN_GRUPO' as PoliticaNumeracion, observaciones: null, justificacionDiferenciaCantidad: null,
  corteValorId: 'val_corte', corteValor: { codigo: 'RECTO', etiqueta: 'Recto' },
  tipoProducto, participantes: [participante], _count: { prendas: 1, participantes: 1 },
};
const colorVersion = {
  id: 'dvc_1', colorPedidoId: 'col_1', nombreCongelado: 'Azul', codigoHexCongelado: '#0000FF', referenciaFisicaCongelada: null,
  cmykCCongelado: 100, cmykMCongelado: 100, cmykYCongelado: 0, cmykKCongelado: 0,
  rol: 'PRINCIPAL' as RolColorDiseno, rolDetalle: null, orden: 0,
};
const version = {
  id: 'ver_1', disenoId: 'dis_1', numero: 1, estado: 'APROBADO' as EstadoDisenoVersion, creadoEn: ahora,
  propuestoEn: ahora, aprobadoEn: ahora, canalAprobacion: 'WHATSAPP' as CanalAprobacion,
  rechazadoEn: null, motivoRechazo: null, congeladaEn: ahora, colores: [colorVersion],
};
const diseno = {
  id: 'dis_1', pedidoId: 'ped_1', nombre: 'Principal', tipoJugador: 'JUGADOR' as TipoJugador, activo: true,
  versionAprobadaId: 'ver_1', creadoEn: ahora,
  productosPermitidos: [{ tipoProductoId: 'tip_1', tipoProducto }],
  configuracion: { id: 'cfg_1', valores: [{ id: 'vc_1', atributoId: 'atr_1', valorAtributoId: 'val_1', atributo: { codigo: 'TELA', nombre: 'Tela' }, valor: { codigo: 'DRY', etiqueta: 'Dry Fit' } }] },
  versiones: [version],
};

describe('contratos de respuesta de BK2', () => {
  it('Diseño', () => {
    esperarContrato(DisenoRespuesta, DisenoRespuesta.desde(diseno));
    esperarContrato(VersionDisenoRespuesta, VersionDisenoRespuesta.desde(version));
    esperarContrato(ColorPedidoRespuesta, ColorPedidoRespuesta.desde({ id: 'col_1', pedidoId: 'ped_1', nombre: 'Azul', codigoHex: '#0000FF', referenciaFisica: null, cmykC: 100, cmykM: 100, cmykY: 0, cmykK: 0 }));
    esperarContrato(EnlaceImagenDisenoRespuesta, EnlaceImagenDisenoRespuesta.desde({ url: 'https://firmada', expiraEnSegundos: 300 }));
    esperarContrato(EliminacionColorVersionRespuesta, EliminacionColorVersionRespuesta.desde({ id: 'dvc_1', eliminado: true }));
    esperarContrato(DiagnosticoCierreDisenoRespuesta, DiagnosticoCierreDisenoRespuesta.desde({ pedidoId: 'ped_1', aptoParaCierre: true, faltantes: [] }));
  });

  it('Lista', () => {
    esperarContrato(GrupoRespuesta, GrupoRespuesta.desde(grupo));
    esperarContrato(ParticipanteRespuesta, ParticipanteRespuesta.desde(participante));
    esperarContrato(ParticipanteDetalleRespuesta, ParticipanteDetalleRespuesta.desde(participante));
    const prendaDetalle = { ...prenda, participante: { id: 'par_1', nombrePersona: 'Juan' }, grupo: { id: 'gru_1', pedidoId: 'ped_1', nombre: 'Principal', cantidadContratada: 1, tipoProductoId: 'tip_1', tipoProducto } };
    esperarContrato(PrendaDetalleRespuesta, PrendaDetalleRespuesta.desde(prendaDetalle));
    esperarContrato(ExcepcionPrendaRespuesta, ExcepcionPrendaRespuesta.desde(excepcion));
    esperarContrato(PersonalizacionRespuesta, PersonalizacionRespuesta.desde(personalizacion));
  });

  it('operaciones auxiliares de Lista', () => {
    esperarContrato(EliminacionGrupoRespuesta, EliminacionGrupoRespuesta.desde({ id: 'gru_1', eliminado: true }));
    esperarContrato(EliminacionParticipanteRespuesta, EliminacionParticipanteRespuesta.desde({ id: 'par_1', eliminado: true }));
    esperarContrato(EliminacionPrendaRespuesta, EliminacionPrendaRespuesta.desde({ id: 'pre_1', eliminado: true }));
    esperarContrato(EliminacionExcepcionRespuesta, EliminacionExcepcionRespuesta.desde({ id: 'exc_1', eliminado: true }));
    esperarContrato(EliminacionPersonalizacionRespuesta, EliminacionPersonalizacionRespuesta.desde({ id: 'per_1', eliminado: true }));
    esperarContrato(CargaMasivaPrendasRespuesta, CargaMasivaPrendasRespuesta.desde({ grupoId: 'gru_1', creados: [{ participanteId: 'par_1', prendaId: 'pre_1' }] }));
    esperarContrato(DiagnosticoCierreListaRespuesta, DiagnosticoCierreListaRespuesta.desde({ pedidoId: 'ped_1', pedidoCodigo: 'SUB-1', aptoParaCierre: true, alertasBloqueantes: [], avisos: [{ codigo: 'REGALO_PENDIENTE', mensaje: 'Se acordó una camiseta de regalo.' }] }));
    esperarContrato(ResumenProduccionRespuesta, ResumenProduccionRespuesta.desde({ pedidoId: 'ped_1', fuente: 'ACEPTADA', totalPrendas: 1, cantidades: { contratadas: 1, ventas: 1, regalos: 0, muestras: 0, totalAPreparar: 1 }, camisetas: 1, shorts: 0, paresMedias: 0, faldas: 0, regalo: { productosDeVenta: 12, maximo: 1, totalAcordado: 1, acordados: [{ tipo: 'CAMISETA', cantidad: 1 }], camisetasRegistradas: 0 } }));
    esperarContrato(ValoresEfectivosPrendaRespuesta, ValoresEfectivosPrendaRespuesta.desde({ prendaId: 'pre_1', valores: [{ atributo: { id: 'atr_1', codigo: 'TELA', nombre: 'Tela' }, valor: { id: 'val_1', codigo: 'DRY', etiqueta: 'Dry Fit' }, fuente: 'DISENO' }] }));
  });

  it('Documentos fuente', () => {
    esperarContrato(DocumentoFuenteRespuesta, DocumentoFuenteRespuesta.desde({ id: 'doc_1', pedidoId: 'ped_1', tipo: 'EXCEL' as TipoDocumentoFuente, nombreOriginal: 'lista.xlsx', mimeType: 'application/xlsx', nota: null, guardadoEn: ahora, guardadoPor: { nombre: 'Ana' } }));
    esperarContrato(DescargaDocumentoFuenteRespuesta, DescargaDocumentoFuenteRespuesta.desde({ url: 'https://firmada', expiraEnSegundos: 300 }));
  });

  it('Portal del cliente', () => {
    const prendaPortal = { ...prenda, diseno: { nombre: 'Principal', tipoJugador: 'JUGADOR' as TipoJugador, versionAprobada: { id: 'ver_1' } } };
    esperarContrato(PrendaPortalRespuesta, PrendaPortalRespuesta.desde(prendaPortal));
    esperarContrato(ParticipantePortalRespuesta, ParticipantePortalRespuesta.desde({ ...participante, prendas: [prendaPortal] }));
    esperarContrato(ExcepcionPortalRespuesta, ExcepcionPortalRespuesta.desde(excepcion));
    esperarContrato(PersonalizacionPortalRespuesta, PersonalizacionPortalRespuesta.desde(personalizacion));
    esperarContrato(ListaPortalClienteRespuesta, ListaPortalClienteRespuesta.desde({ enlace: { expiraEn: ahora }, pedido: { id: 'ped_1', codigo: 'SUB-1', estado: 'EN_RECOLECCION' }, grupos: [{ ...grupo, participantes: [{ ...participante, prendas: [prendaPortal] }] }] }));
    esperarContrato(EnlaceClienteCreadoRespuesta, EnlaceClienteCreadoRespuesta.desde({ pedidoId: 'ped_1', creadoEn: ahora, expiraEn: ahora, token: 'secreto', url: 'https://portal/lista/secreto' }));
    esperarContrato(RevocacionEnlaceClienteRespuesta, RevocacionEnlaceClienteRespuesta.desde({ pedidoId: 'ped_1', revocados: 1 }));
    esperarContrato(ImagenMockupPortalRespuesta, ImagenMockupPortalRespuesta.desde({ url: 'https://firmada', expiraEnSegundos: 300 }));
    esperarContrato(ConfirmacionListaPortalRespuesta, ConfirmacionListaPortalRespuesta.desde({ pedido: { id: 'ped_1', codigo: 'SUB-1', estado: 'EN_REVISION' }, bloque: 'LISTA', estado: 'CERRADO', canal: 'CLIENTE_ENLACE', versionId: 'vb_1' }));
    esperarContrato(EliminacionPortalRespuesta, EliminacionPortalRespuesta.desde({ id: 'pre_1', eliminado: true }));
  });
});

describe('seguridad y formato de respuestas BK2', () => {
  it('no expone campos internos ni referencias privadas', () => {
    const respuestas = [DisenoRespuesta.desde(diseno), GrupoRespuesta.desde(grupo), ListaPortalClienteRespuesta.desde({ enlace: { expiraEn: ahora }, pedido: { id: 'ped_1', codigo: 'SUB-1', estado: 'EN_RECOLECCION' }, grupos: [] })];
    const prohibidos = ['actualizadoEn', 'creadoPorId', 'creadoPorUsuarioId', 'creadoPorEnlaceId', 'tokenHash', 'imagenUrl', 'archivoUrl', 'storage://'];
    const texto = JSON.stringify(respuestas);
    for (const campo of prohibidos) expect(texto).not.toContain(campo);
  });

  it('convierte fechas a ISO 8601 UTC', () => {
    expect(DisenoRespuesta.desde(diseno).creadoEn).toBe('2026-10-23T14:00:00.000Z');
    expect(DocumentoFuenteRespuesta.desde({ id: 'doc_1', pedidoId: 'ped_1', tipo: 'PDF' as TipoDocumentoFuente, nombreOriginal: 'a.pdf', guardadoEn: ahora }).guardadoEn).toBe('2026-10-23T14:00:00.000Z');
  });
});
