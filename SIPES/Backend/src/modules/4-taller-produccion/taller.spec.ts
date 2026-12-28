import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { RolUsuario } from '@prisma/client';
import { AuditoriaService } from '../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../5-auditoria/notificaciones/notificaciones.service';
import { NestingService } from './nesting/nesting.service';
import { PreparacionService } from './preparacion/preparacion.service';
import { ProduccionService } from './produccion/produccion.service';

const versiones = (grupos: object[], telaPedido: object | null = null, disenos: object[] = [{ id: 'dis_1', configuracion: [] }]) => ({
  findMany: jest.fn().mockResolvedValue([
    { id: 'vl1', contenido: { datos: { grupos, telaPedido } } },
    { id: 'vd1', contenido: { datos: { disenos } } },
  ]),
});
const prendaCerrada = { diseno: { id: 'dis_1', nombre: 'Principal' }, excepciones: [] as object[] };
const grupoCerrado = (codigo: string, cantidad = 1) => ({ producto: { codigo }, participantes: Array.from({ length: cantidad }, () => ({ prendas: [prendaCerrada] })) });

const recepcion = { usuarioId: 'usr_rec' };
const disenador = { usuarioId: 'usr_dis' };

function crearTx(extra: Record<string, any> = {}) {
  return {
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
    ...extra,
  };
}

function crearPrisma(tx: any, extra: Record<string, any> = {}) {
  const prisma: any = {
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
    regaloAcordado: { findFirst: jest.fn().mockResolvedValue(null) },
    banderolaRegalo: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue(null) },
    ...extra,
  };
  return prisma;
}

describe('PreparacionService', () => {
  const detalleVacio = { enlaceCorel: 'https://drive.google.com/file/d/ejemplo/view', id: 'prep_1', pedidoId: 'ped_1', numero: 1, estado: 'BORRADOR', detalles: [], versionBloqueListaId: 'vl1', versionBloqueDisenoId: 'vd1', versionBloqueDiseno: { id: 'vd1', numero: 1 }, versionBloqueLista: { id: 'vl1', numero: 1 } };

  function entorno() {
    const tx: any = crearTx({
      bloquePedido: {
        findMany: jest.fn().mockResolvedValue([
          { tipo: 'DISENO', versiones: [{ id: 'vd1', numero: 1 }] },
          { tipo: 'LISTA', versiones: [{ id: 'vl1', numero: 1 }] },
        ]),
      },
      preparacionProduccion: { aggregate: jest.fn().mockResolvedValue({ _max: { numero: 1 } }), findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'prep_2' }), update: jest.fn(), findUnique: jest.fn().mockResolvedValue({ id: 'prep_1', estado: 'BORRADOR' }) },
      preparacionProduccionDetalle: { create: jest.fn().mockResolvedValue({ id: 'det_nuevo' }), update: jest.fn(), delete: jest.fn(), findUnique: jest.fn().mockResolvedValue({ id: 'det_1' }) },
      pedido: { findUnique: jest.fn().mockResolvedValue({ codigo: 'SUB-000001', responsableInternoId: 'dest_1' }) },
      usuario: { findMany: jest.fn().mockResolvedValue([{ id: 'dest_1' }]) },
      notificacion: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    });
    const prisma = crearPrisma(tx, {
      pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_DISENO' }) },
      preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(detalleVacio), findMany: jest.fn() },
      valorConfiguracionDiseno: { findFirst: jest.fn().mockResolvedValue({ valorAtributoId: 'tela_dry' }) },
      versionBloque: versiones([grupoCerrado('CAMISETA')]),
    });
    const archivos = {
      subirPreview: jest.fn().mockResolvedValue({ path: 'preparacion/a.png', referencia: 'storage://sipes-taller/preparacion/a.png' }),
      firmar: jest.fn().mockResolvedValue({ url: 'https://x', expiraEnSegundos: 300 }),
      eliminar: jest.fn().mockResolvedValue(undefined),
    };
    const auditoria = new AuditoriaService(prisma);
    const servicio = new PreparacionService(prisma, auditoria, new NotificacionesService(prisma, new AuditoriaService(prisma)), archivos as any);
    return { tx, prisma, archivos, servicio };
  }

  it('el intento solo se crea durante EN_DISENO y numera sobre los cierres vigentes', async () => {
    const { servicio, prisma, tx } = entorno();
    prisma.pedido.findUnique.mockResolvedValueOnce({ estado: 'EN_REVISION' });
    await expect(servicio.crear('ped_1', disenador)).rejects.toBeInstanceOf(ConflictException);

    prisma.preparacionProduccion.findUnique.mockResolvedValue({ ...detalleVacio, id: 'prep_2', numero: 2 });
    await servicio.crear('ped_1', disenador);

    expect(tx.preparacionProduccion.create.mock.calls[0][0].data).toEqual({
      pedidoId: 'ped_1', formato: 'PARTES', numero: 2, versionBloqueDisenoId: 'vd1', versionBloqueListaId: 'vl1', creadoPorId: 'usr_dis', heredaDeId: null,
    });
  });

  it('impide enviar a revisión si falta el enlace de CorelDRAW', async () => {
    const { servicio, prisma, tx } = entorno();
    prisma.preparacionProduccion.findUnique.mockResolvedValue({ ...detalleVacio, enlaceCorel: null });
    await expect(servicio.enviarRevision('prep_1', disenador)).rejects.toThrow('Registra el enlace de CorelDRAW');
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
  });

  it('guarda el CDR con ZIP vacío y exige que la preparación aún se pueda editar', async () => {
    const { servicio, tx } = entorno();
    tx.preparacionProduccion.findUnique.mockResolvedValue({ estado: 'OBSERVADA', pedido: { estado: 'EN_DISENO' } });
    await servicio.guardarEnlaces('prep_1', { enlaceCorel: 'https://drive.google.com/file/d/ejemplo/view', enlaceZipTiff: null }, disenador);
    expect(tx.preparacionProduccion.update).toHaveBeenCalledWith({
      where: { id: 'prep_1' },
      data: { enlaceCorel: 'https://drive.google.com/file/d/ejemplo/view', enlaceZipTiff: null },
    });
    expect(tx.preparacionProduccion.update).toHaveBeenCalledTimes(1);

    tx.preparacionProduccion.findUnique.mockResolvedValue({ estado: 'APROBADA', pedido: { estado: 'EN_DISENO' } });
    await expect(servicio.guardarEnlaces('prep_1', { enlaceZipTiff: 'https://drive.google.com/zip' }, disenador)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.preparacionProduccion.update).toHaveBeenCalledTimes(1);
  });

  it('rechaza enlaces sin HTTPS o con credenciales', async () => {
    const { servicio } = entorno();
    await expect(servicio.guardarEnlaces('prep_1', { enlaceCorel: 'http://drive.google.com/archivo' }, disenador)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardarEnlaces('prep_1', { enlaceCorel: 'https://usuario@drive.google.com/archivo' }, disenador)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('enviar a revisión avisa a Recepción y marca quién envió', async () => {
    const { servicio, tx } = entorno();

    await servicio.enviarRevision('prep_1', disenador);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data).toMatchObject({ estado: 'PARA_REVISION', enviadoPorId: 'usr_dis' });
    expect(tx.usuario.findMany.mock.calls[0][0].where.rol.in).toEqual([RolUsuario.RECEPCIONISTA]);
    expect(tx.notificacion.createMany.mock.calls[0][0].data[0]).toMatchObject({ tipo: 'PREPARACION_PARA_REVISION', entidadId: 'prep_1' });
  });

  it('observar exige comentario y avisa a Diseño; solo aplica a lo enviado a revisión', async () => {
    const { servicio, prisma, tx } = entorno();
    await expect(servicio.observar('prep_1', 'Falta margen', recepcion)).rejects.toBeInstanceOf(ConflictException);

    prisma.preparacionProduccion.findUnique.mockResolvedValue({ ...detalleVacio, estado: 'PARA_REVISION' });
    await expect(servicio.observar('prep_1', '   ', recepcion)).rejects.toBeInstanceOf(BadRequestException);
    await servicio.observar('prep_1', 'Falta margen', recepcion);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data).toMatchObject({ estado: 'OBSERVADA', comentarioRevision: 'Falta margen', revisadoPorId: 'usr_rec' });
    expect(tx.usuario.findMany.mock.calls[0][0].where.rol.in).toEqual([RolUsuario.DISENO]);
  });

  it('aprobar registra al revisor y solo procede desde PARA_REVISION', async () => {
    const { servicio, prisma, tx } = entorno();
    await expect(servicio.aprobar('prep_1', undefined, recepcion)).rejects.toBeInstanceOf(ConflictException);

    prisma.preparacionProduccion.findUnique.mockResolvedValue({ ...detalleVacio, estado: 'PARA_REVISION' });
    tx.pedido.findUnique.mockResolvedValue({ codigo: 'SUB-000001', disenadorId: 'dis_1', coDisenadorId: 'dis_2' });
    await servicio.aprobar('prep_1', ' Conforme ', recepcion);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data).toMatchObject({ estado: 'APROBADA', revisadoPorId: 'usr_rec', comentarioRevision: 'Conforme' });
    expect(tx.usuario.findMany.mock.calls[0][0].where.OR).toEqual([{ rol: RolUsuario.DISENO, id: { in: ['dis_1', 'dis_2'] } }]);
    expect(tx.notificacion.createMany.mock.calls[0][0].data[0]).toMatchObject({ tipo: 'PREPARACION_APROBADA', entidadId: 'prep_1' });
  });

  it('obtener lista los diseños usados que aún no tienen detalle', async () => {
    const { servicio } = entorno();

    const preparacion = await servicio.obtener('prep_1');

    expect(preparacion.disenosPendientes).toEqual([{ id: 'dis_1', nombre: 'Principal' }]);
  });

  it('una preparación inexistente responde 404', async () => {
    const { servicio, prisma } = entorno();
    prisma.preparacionProduccion.findUnique.mockResolvedValue(null);

    await expect(servicio.obtener('prep_x')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('Preparacion por partes', () => {
  it('valida las telas y los previews antes de enviar', async () => {
    const telas = [{ id: 'tela_win', codigo: 'WIN_FRESH', etiqueta: 'Win Fresh' }, { id: 'tela_nova', codigo: 'NOVA', etiqueta: 'Nova' }];
    const preparacion = { id: 'prep_1', pedidoId: 'ped_1', estado: 'BORRADOR', enlaceCorel: 'https://drive.google.com/file/d/ejemplo/view', formato: 'PARTES', partes: [] as any[], detalles: [] as any[], versionBloqueListaId: 'vl1', versionBloqueDisenoId: 'vd1', versionBloqueDiseno: { id: 'vd1', numero: 1 }, versionBloqueLista: { id: 'vl1', numero: 1 } };
    const tx: any = crearTx({ preparacionParte: { aggregate: jest.fn().mockResolvedValueOnce({ _max: { numero: null } }).mockResolvedValueOnce({ _max: { numero: 1 } }), create: jest.fn().mockResolvedValue({ id: 'p1' }), findUnique: jest.fn().mockResolvedValue({ id: 'p1' }) }, preparacionProduccion: { update: jest.fn(), findUnique: jest.fn().mockResolvedValue({ id: 'prep_1', estado: 'PARA_REVISION' }) }, pedido: { findUnique: jest.fn().mockResolvedValue({ codigo: 'SUB-1' }) }, usuario: { findMany: jest.fn().mockResolvedValue([]) }, notificacion: { createMany: jest.fn() } });
    const prisma: any = crearPrisma(tx, {
      preparacionProduccion: { findUnique: jest.fn().mockImplementation(async () => preparacion) },
      pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_DISENO' }) },
      valorAtributo: { findMany: jest.fn().mockResolvedValue(telas) },
      tipoProducto: { findMany: jest.fn().mockResolvedValue([{ codigo: 'CAMISETA_SHORT' }]) },
      versionBloque: versiones([grupoCerrado('CAMISETA_SHORT')], null, [{ id: 'dis_1', configuracion: [
        { atributoCodigo: 'TELA', valorId: 'tela_win', valorCodigo: 'WIN_FRESH', valorEtiqueta: 'Win Fresh' },
        { atributoCodigo: 'TELA_SHORT', valorId: 'short_nova', valorCodigo: 'NOVA', valorEtiqueta: 'Nova' },
      ] }]),
    });
    const archivos: any = { subirPreview: jest.fn(), eliminar: jest.fn(), firmar: jest.fn() };
    const servicio = new PreparacionService(prisma, new AuditoriaService(prisma), new NotificacionesService(prisma, new AuditoriaService(prisma)), archivos);
    expect((await servicio.obtener('prep_1')).telasPedido).toEqual([telas[1], telas[0]]);
    await servicio.guardarParte('prep_1', undefined, { tipo: 'TELA', telaValorId: 'tela_win', anchoCm: 178, largoCm: 548 }, undefined, disenador);
    expect(tx.preparacionParte.create.mock.calls[0][0].data).toMatchObject({ numero: 1, telaValorId: 'tela_win', anchoCm: 178, largoCm: 548 });
    await servicio.guardarParte('prep_1', undefined, { tipo: 'RIB', anchoCm: 125, largoCm: 391 }, undefined, disenador);
    expect(tx.preparacionParte.create.mock.calls[1][0].data).toMatchObject({ numero: 2, tipo: 'RIB', telaValorId: null, anchoCm: 125, largoCm: 391 });
    await expect(servicio.enviarRevision('prep_1', disenador)).rejects.toBeInstanceOf(BadRequestException);
    preparacion.partes = [{ id: 'p1', tipo: 'TELA', telaValorId: 'tela_win', imagenPreviewUrl: 'storage://win' }, { id: 'p2', tipo: 'TELA', telaValorId: 'tela_nova', imagenPreviewUrl: null }];
    await expect(servicio.enviarRevision('prep_1', disenador)).rejects.toBeInstanceOf(BadRequestException);
    preparacion.partes[1].imagenPreviewUrl = 'storage://nova';
    await servicio.enviarRevision('prep_1', disenador);
    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('PARA_REVISION');
  });
});

describe('Telas del pedido en la preparación por partes', () => {
  it('usa la tela del pedido para las prendas y mangas sin tela propia', async () => {
    const tela = { id: 'tela_puma', codigo: 'PUMA', etiqueta: 'Puma' };
    const preparacion = { id: 'prep_1', pedidoId: 'ped_1', estado: 'BORRADOR', enlaceCorel: 'https://drive.google.com/file/d/ejemplo/view', formato: 'PARTES', partes: [] as any[], detalles: [] as any[], versionBloqueListaId: 'vl1', versionBloqueDisenoId: 'vd1', versionBloqueDiseno: { id: 'vd1', numero: 1 }, versionBloqueLista: { id: 'vl1', numero: 1 } };
    const prisma: any = crearPrisma(crearTx({}), {
      preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(preparacion) },
      valorAtributo: { findMany: jest.fn().mockResolvedValue([tela]) },
      tipoProducto: { findMany: jest.fn().mockResolvedValue([]) },
      versionBloque: versiones([grupoCerrado('CAMISETA', 2)], { codigo: 'PUMA', etiqueta: 'Puma' }),
    });
    const servicio = new PreparacionService(prisma, new AuditoriaService(prisma), {} as any, {} as any);

    expect((await servicio.obtener('prep_1')).telasPedido).toEqual([tela]);
  });
});

describe('Eliminación de partes de preparación', () => {
  it('rechaza partes intermedias y permite eliminar la última de toda la preparación', async () => {
    const partes = [
      { id: 'p1', numero: 1, tipo: 'TELA', imagenPreviewUrl: null },
      { id: 'p2', numero: 2, tipo: 'TELA', imagenPreviewUrl: null },
      { id: 'p3', numero: 3, tipo: 'RIB', imagenPreviewUrl: 'preview-rib' },
    ];
    const preparacion = { id: 'prep_1', pedidoId: 'ped_1', estado: 'BORRADOR', formato: 'PARTES', partes };
    const tx: any = {
      $queryRaw: jest.fn(),
      preparacionParte: { findFirst: jest.fn().mockResolvedValue({ id: 'p3' }), delete: jest.fn().mockResolvedValue(partes[2]) },
    };
    const prisma: any = { preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(preparacion) } };
    const auditoria: any = { transaccion: jest.fn((_pedido, _actor, accion) => accion(tx)) };
    const archivos: any = { eliminar: jest.fn().mockResolvedValue(undefined) };
    const servicio = new PreparacionService(prisma, auditoria, {} as any, archivos);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as any);

    await expect(servicio.eliminarParte('prep_1', 'p2', disenador)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.preparacionParte.delete).not.toHaveBeenCalled();
    expect(archivos.eliminar).not.toHaveBeenCalled();

    await servicio.eliminarParte('prep_1', 'p3', disenador);
    expect(tx.preparacionParte.delete).toHaveBeenCalledWith({ where: { id: 'p3' } });
    expect(archivos.eliminar).toHaveBeenCalledWith('preview-rib');
  });
});
describe('ProduccionService', () => {
  const operario = { id: 'usr_ope', rol: RolUsuario.OPERARIO_PRODUCCION };

  function entorno(estado: string) {
    const tx: any = crearTx({ controlProduccion: { findUnique: jest.fn(), create: jest.fn().mockResolvedValue({ id: 'ctl_nuevo' }), update: jest.fn() }, pedido: { findUnique: jest.fn().mockResolvedValue({ codigo: 'SUB-1' }) }, datosEntrega: { findUnique: jest.fn().mockResolvedValue(null) } });
    const prisma = crearPrisma(tx, {
      pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1', estado }) },
      controlProduccion: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    const pedidos = { avanzarEnTransaccion: jest.fn().mockResolvedValue(undefined) };
    const notificaciones = { notificar: jest.fn().mockResolvedValue({ creadas: 1 }) };
    return { tx, prisma, pedidos, notificaciones, servicio: new ProduccionService(prisma, new AuditoriaService(prisma), pedidos as any, notificaciones as any) };
  }

  it('iniciar crea el registro y avanza a EN_PRODUCCION en la misma transacción', async () => {
    const { servicio, tx, pedidos } = entorno('COLA_PRODUCCION');
    tx.controlProduccion.findUnique.mockResolvedValue(null);

    await servicio.iniciar('ped_1', operario);

    expect(tx.controlProduccion.create.mock.calls[0][0].data).toMatchObject({ pedidoId: 'ped_1', iniciadoPorId: 'usr_ope' });
    expect(pedidos.avanzarEnTransaccion).toHaveBeenCalledWith(expect.anything(), 'ped_1', 'EN_PRODUCCION', operario);
  });

  it('solo se inicia desde la cola y una sola vez', async () => {
    const { servicio, tx } = entorno('EN_DISENO');
    await expect(servicio.iniciar('ped_1', operario)).rejects.toBeInstanceOf(ConflictException);

    const otra = entorno('COLA_PRODUCCION');
    otra.tx.controlProduccion.findUnique.mockResolvedValue({ id: 'ctl_1', iniciadoEn: new Date() });
    await expect(otra.servicio.iniciar('ped_1', operario)).rejects.toThrow('ya fue iniciada');
    expect(tx.controlProduccion.create).not.toHaveBeenCalled();
    expect(otra.pedidos.avanzarEnTransaccion).not.toHaveBeenCalled();
  });

  it('finalizar registra el fin y avanza a LISTO_PARA_ENTREGA', async () => {
    const { servicio, tx, pedidos, notificaciones } = entorno('EN_PRODUCCION');
    tx.controlProduccion.findUnique.mockResolvedValue({ id: 'ctl_1', finalizadoEn: null });

    await servicio.finalizar('ped_1', operario);

    expect(tx.controlProduccion.update.mock.calls[0][0]).toMatchObject({ where: { id: 'ctl_1' }, data: { finalizadoPorId: 'usr_ope' } });
    expect(pedidos.avanzarEnTransaccion).toHaveBeenCalledWith(expect.anything(), 'ped_1', 'LISTO_PARA_ENTREGA', operario);
    expect(notificaciones.notificar).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ tipo: 'PRODUCCION_FINALIZADA', mensaje: expect.stringContaining('Registra los datos de entrega') }));
  });

  it('al finalizar pide revisar la entrega si ya fue registrada', async () => {
    const { servicio, tx, notificaciones } = entorno('EN_PRODUCCION');
    tx.controlProduccion.findUnique.mockResolvedValue({ id: 'ctl_1', finalizadoEn: null });
    tx.datosEntrega.findUnique.mockResolvedValue({ id: 'ent_1' });
    await servicio.finalizar('ped_1', operario);
    expect(notificaciones.notificar).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ tipo: 'PRODUCCION_FINALIZADA', mensaje: expect.stringContaining('Revisa los datos') }));
  });

  it('finalizar exige producción en curso y sin finalización previa', async () => {
    const { servicio } = entorno('COLA_PRODUCCION');
    await expect(servicio.finalizar('ped_1', operario)).rejects.toBeInstanceOf(ConflictException);

    const sinInicio = entorno('EN_PRODUCCION');
    sinInicio.tx.controlProduccion.findUnique.mockResolvedValue(null);
    await expect(sinInicio.servicio.finalizar('ped_1', operario)).rejects.toBeInstanceOf(ConflictException);

    const terminada = entorno('EN_PRODUCCION');
    terminada.tx.controlProduccion.findUnique.mockResolvedValue({ id: 'ctl_1', finalizadoEn: new Date() });
    await expect(terminada.servicio.finalizar('ped_1', operario)).rejects.toThrow('ya fue finalizada');
  });

  it('un pedido inexistente responde 404', async () => {
    const { servicio, prisma } = entorno('COLA_PRODUCCION');
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.iniciar('ped_x', operario)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('NestingService', () => {
  function entorno() {
    const tx: any = crearTx({ nestingParte: { aggregate: jest.fn().mockResolvedValue({ _max: { numeroParte: 4 } }), create: jest.fn().mockResolvedValue({ id: 'parte_nueva' }) } });
    const base = {
      id: 'nes_1',
      largoTotalCm: 1000,
      partes: [
        { id: 'p1', anchoCm: 60, largoCm: 100, pedido: { id: 'ped_1', codigo: 'SUB-000001' } },
        { id: 'p2', anchoCm: 60, largoCm: 50, pedido: { id: 'ped_1', codigo: 'SUB-000001' } },
        { id: 'p3', anchoCm: 100, largoCm: 90, pedido: { id: 'ped_2', codigo: 'SUB-000002' } },
      ],
    };
    const prisma = crearPrisma(tx, {
      nesting: { findUnique: jest.fn().mockResolvedValue(base), create: jest.fn().mockResolvedValue({ id: 'nes_1' }), update: jest.fn(), findMany: jest.fn().mockResolvedValue([base]) },
      valorAtributo: { findFirst: jest.fn().mockResolvedValue({ id: 'tela_dry' }) },
      pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
      nestingParte: { findFirst: jest.fn() },
    });
    const archivos = {
      subirPreview: jest.fn().mockResolvedValue({ path: 'nesting/a.png', referencia: 'storage://sipes-taller/nesting/a.png' }),
      firmar: jest.fn(),
      eliminar: jest.fn().mockResolvedValue(undefined),
    };
    return { tx, prisma, archivos, servicio: new NestingService(prisma, new AuditoriaService(prisma), archivos as any) };
  }

  it('el consumo por pedido sale de sus partes y reparte el largo total en proporción al área', async () => {
    const { servicio } = entorno();

    const nesting = await servicio.obtener('nes_1');

    expect(nesting.areaPartesCm2).toBe(6000 + 3000 + 9000);
    expect(nesting.consumoPorPedido).toEqual([
      { pedidoId: 'ped_1', pedidoCodigo: 'SUB-000001', partes: 2, areaCm2: 9000, largoProporcionalCm: 500 },
      { pedidoId: 'ped_2', pedidoCodigo: 'SUB-000002', partes: 1, areaCm2: 9000, largoProporcionalCm: 500 },
    ]);
  });

  it('un nesting sin partes tiene consumo vacío', async () => {
    const { servicio, prisma } = entorno();
    prisma.nesting.findUnique.mockResolvedValue({ id: 'nes_2', largoTotalCm: 800, partes: [] });

    const nesting = await servicio.obtener('nes_2');

    expect(nesting.consumoPorPedido).toEqual([]);
    expect(nesting.areaPartesCm2).toBe(0);
  });

  it('crear exige que la tela sea un valor activo de TELA y usa 180 cm por defecto', async () => {
    const { servicio, prisma } = entorno();
    prisma.valorAtributo.findFirst.mockResolvedValueOnce(null);
    await expect(servicio.crear({ codigo: 'N1', telaId: 'x', largoTotalCm: 500 }, undefined, disenador)).rejects.toBeInstanceOf(BadRequestException);

    await servicio.crear({ codigo: ' N1 ', telaId: 'tela_dry', largoTotalCm: 500 }, undefined, disenador);

    expect(prisma.nesting.create.mock.calls[0][0].data).toMatchObject({ codigo: 'N1', telaId: 'tela_dry', anchoImpresionCm: 180, largoTotalCm: 500, imagenPreviewUrl: null, creadoPorId: 'usr_dis' });
  });

  it('si no se puede crear el nesting se elimina el preview subido', async () => {
    const { servicio, prisma, archivos } = entorno();
    prisma.nesting.create.mockRejectedValue(new Error('duplicado'));

    await expect(servicio.crear({ codigo: 'N1', telaId: 'tela_dry', largoTotalCm: 500 }, {} as Express.Multer.File, disenador)).rejects.toThrow('duplicado');
    expect(archivos.eliminar).toHaveBeenCalledWith('storage://sipes-taller/nesting/a.png');
  });

  it('agregar una parte numera la siguiente dentro del pedido de la parte y la audita en ese pedido', async () => {
    const { servicio, tx } = entorno();

    await servicio.agregarParte('nes_1', { pedidoId: 'ped_1', preparacionProduccionDetalleId: 'det_1', anchoCm: 60, largoCm: 70 }, disenador);

    expect(tx.nestingParte.create.mock.calls[0][0].data).toEqual({
      nestingId: 'nes_1', pedidoId: 'ped_1', preparacionProduccionDetalleId: 'det_1', numeroParte: 5, anchoCm: 60, largoCm: 70, esRib: false,
    });
    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({ pedidoId: 'ped_1', entidad: 'NestingParte' });
  });

  it('asocia una parte TIF aprobada usando sus medidas', async () => {
    const { servicio, prisma, tx } = entorno();
    prisma.preparacionParte = { findUnique: jest.fn().mockResolvedValue({ id: 'tif_1', tipo: 'TELA', anchoCm: 178, largoCm: 548, preparacionProduccion: { pedidoId: 'ped_1', estado: 'APROBADA' } }) };

    await servicio.agregarParte('nes_1', { pedidoId: 'ped_1', preparacionParteId: 'tif_1' }, disenador);

    expect(tx.nestingParte.create.mock.calls[0][0].data).toMatchObject({ preparacionParteId: 'tif_1', anchoCm: 178, largoCm: 548, esRib: false });
  });

  it('una parte de un pedido inexistente se rechaza y quitar una ajena responde 404', async () => {
    const { servicio, prisma } = entorno();
    prisma.pedido.findUnique.mockResolvedValue(null);
    await expect(servicio.agregarParte('nes_1', { pedidoId: 'x', preparacionProduccionDetalleId: 'd', anchoCm: 1, largoCm: 1 }, disenador)).rejects.toBeInstanceOf(BadRequestException);

    prisma.nestingParte.findFirst.mockResolvedValue(null);
    await expect(servicio.quitarParte('nes_1', 'otra', disenador)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('el preview solo se enlaza si existe', async () => {
    const { servicio, prisma } = entorno();
    prisma.nesting.findUnique.mockResolvedValue({ imagenPreviewUrl: null });

    await expect(servicio.enlacePreview('nes_1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
