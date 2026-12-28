import { GoneException, NotFoundException } from '@nestjs/common';
import { EnlaceClienteService } from './enlace-cliente.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { DisenoPortalRespuesta } from './dto/enlace-cliente.respuesta';

describe('EnlaceClienteService', () => {
  const tx = {
    enlaceClientePedido: { findUnique: jest.fn() },
    bloquePedido: { findUnique: jest.fn() },
    grupo: { findFirst: jest.fn() },
    participante: { create: jest.fn() },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const prisma = {
    $transaction: jest.fn(),
    enlaceClientePedido: { findUnique: jest.fn() },
  };
  const service = new EnlaceClienteService(prisma as any, {} as any, {} as any, new AuditoriaService(prisma as any), { get: () => undefined } as any);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx));
    prisma.enlaceClientePedido.findUnique.mockResolvedValue({ pedidoId: 'p1' });
    tx.$queryRaw.mockResolvedValue([{ id: 'p1' }]);
    tx.enlaceClientePedido.findUnique.mockResolvedValue({
      id: 'e1',
      pedidoId: 'p1',
      revocadoEn: null,
      expiraEn: new Date(Date.now() + 60000),
      pedido: { estado: 'EN_RECOLECCION' },
    });
    tx.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });
  });

  it('rechaza un grupo de otro pedido aunque el token sea válido', async () => {
    tx.grupo.findFirst.mockResolvedValue(null);
    await expect(service.crearParticipante('token', 'otro-grupo', { nombrePersona: 'Ana' })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.participante.create).not.toHaveBeenCalled();
  });

  it('rechaza escribir si el enlace fue revocado tras obtener el pedido', async () => {
    tx.enlaceClientePedido.findUnique.mockResolvedValue({
      id: 'e1',
      pedidoId: 'p1',
      revocadoEn: new Date(),
      expiraEn: new Date(Date.now() + 60000),
      pedido: { estado: 'EN_RECOLECCION' },
    });
    await expect(service.crearParticipante('token', 'g1', { nombrePersona: 'Ana' })).rejects.toBeInstanceOf(GoneException);
    expect(tx.grupo.findFirst).not.toHaveBeenCalled();
  });

  it('atribuye al enlace, no a un usuario, los cambios hechos con el token', async () => {
    tx.grupo.findFirst.mockResolvedValue({ id: 'g1' });
    tx.participante.create.mockResolvedValue({ id: 'par1', grupoId: 'g1', nombrePersona: 'Ana' });

    await service.crearParticipante('token', 'g1', { nombrePersona: 'Ana' });

    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      pedidoId: 'p1',
      entidad: 'Participante',
      entidadId: 'par1',
      origen: 'CLIENTE_ENLACE',
      autorUsuarioId: null,
      autorEnlaceId: 'e1',
    });
  });

  it('no registra cambios cuando el enlace ya no autoriza escribir', async () => {
    tx.enlaceClientePedido.findUnique.mockResolvedValue({
      id: 'e1',
      pedidoId: 'p1',
      revocadoEn: new Date(),
      expiraEn: new Date(Date.now() + 60000),
      pedido: { estado: 'EN_RECOLECCION' },
    });

    await expect(service.crearParticipante('token', 'g1', { nombrePersona: 'Ana' })).rejects.toBeInstanceOf(GoneException);
    expect(tx.registroCambio.create).not.toHaveBeenCalled();
  });
  describe('lecturas públicas con el token', () => {
    const prismaLectura = {
      grupo: { findMany: jest.fn().mockResolvedValue([{ tipoProductoId: 'tp1' }, { tipoProductoId: 'tp2', productosPermitidosIds: ['tp2', 'tp3'] }]) },
      enlaceClientePedido: { findUnique: jest.fn() },
      tallaCatalogo: { findMany: jest.fn().mockResolvedValue([]) },
      diseno: { findMany: jest.fn().mockResolvedValue([]) },
      atributo: { findMany: jest.fn().mockResolvedValue([]) },
      ubicacionPersonalizacion: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const lectura = new EnlaceClienteService(prismaLectura as any, {} as any, {} as any, {} as any, { get: () => undefined } as any);

    it('limita las tallas a los productos del pedido del enlace', async () => {
      prismaLectura.enlaceClientePedido.findUnique.mockResolvedValue({
        id: 'e1', pedidoId: 'p1', revocadoEn: null, expiraEn: new Date(Date.now() + 60000), pedido: { estado: 'EN_RECOLECCION' },
      });
      await lectura.catalogoTallas('token', 'tp1');
      expect(prismaLectura.tallaCatalogo.findMany.mock.calls[0][0].where).toEqual({
        activo: true,
        tipoProducto: { activo: true },
        tipoProductoId: { in: ['tp1', 'tp2', 'tp3'], equals: 'tp1' },
      });
    });

    it('lista solo los diseños activos del pedido del enlace', async () => {
      await lectura.catalogoDisenos('token');
      expect(prismaLectura.diseno.findMany.mock.calls[0][0].where).toEqual({ pedidoId: 'p1', activo: true });
    });

    it('rechaza una lectura con un enlace revocado', async () => {
      prismaLectura.enlaceClientePedido.findUnique.mockResolvedValue({
        id: 'e1', pedidoId: 'p1', revocadoEn: new Date(), expiraEn: new Date(Date.now() + 60000), pedido: { estado: 'EN_RECOLECCION' },
      });
      await expect(lectura.catalogoAtributos('token')).rejects.toBeInstanceOf(GoneException);
      await expect(lectura.catalogoUbicaciones('token')).rejects.toBeInstanceOf(GoneException);
    });

    it('rechaza una lectura con un token desconocido', async () => {
      prismaLectura.enlaceClientePedido.findUnique.mockResolvedValue(null);
      await expect(lectura.catalogoDisenos('token')).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});

describe('DisenoPortalRespuesta: configuración del diseño', () => {
  const base = { id: 'dis1', nombre: 'Principal', tipoJugador: 'JUGADOR' as const, versionAprobadaId: 'v3', productosPermitidos: [{ tipoProductoId: 'tp1' }] };

  it('expone el valor que el diseño tiene para cada atributo, para que el cliente no elija el mismo en una excepción', () => {
    const salida = DisenoPortalRespuesta.desde({
      ...base,
      configuracion: {
        valores: [
          { atributoId: 'at_tela', valorAtributoId: 'va_dry', atributo: { codigo: 'TELA', nombre: 'Tela' }, valor: { codigo: 'DRY_FIT', etiqueta: 'Dry Fit' } },
          { atributoId: 'at_manga', valorAtributoId: 'va_corta', atributo: { codigo: 'MANGA', nombre: 'Manga' }, valor: { codigo: 'CORTA', etiqueta: 'Corta' } },
        ],
      },
    });

    expect(salida.configuracion).toEqual([
      { atributoId: 'at_tela', atributoCodigo: 'TELA', atributoNombre: 'Tela', valorAtributoId: 'va_dry', valorCodigo: 'DRY_FIT', valorEtiqueta: 'Dry Fit' },
      { atributoId: 'at_manga', atributoCodigo: 'MANGA', atributoNombre: 'Manga', valorAtributoId: 'va_corta', valorCodigo: 'CORTA', valorEtiqueta: 'Corta' },
    ]);
    expect(salida.tiposProductoIds).toEqual(['tp1']);
  });

  it('un diseño sin configuración devuelve una lista vacía, no null', () => {
    expect(DisenoPortalRespuesta.desde({ ...base, configuracion: null }).configuracion).toEqual([]);
    expect(DisenoPortalRespuesta.desde(base).configuracion).toEqual([]);
  });
});
