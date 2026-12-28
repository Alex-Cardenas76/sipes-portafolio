import { NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { filasDeReferencia } from './lista-referencia';
import { ListaCerrada } from './referencia-aceptada';
import { PreparacionService } from './preparacion.service';

const ENTALLADO = { codigo: 'ENTALLADO', etiqueta: 'Entallado' };
const VARON = { codigo: 'VARON', etiqueta: 'Varón' };
const talla = (codigo: string) => ({ codigo, etiqueta: codigo });

const prenda = (extra: Record<string, unknown> = {}) => ({
  diseno: { id: 'dis_1', nombre: 'Principal' },
  excepciones: [],
  nombreEnPrenda: 'PEREZ',
  numero: '10',
  genero: 'HOMBRE',
  tipoPrenda: 'VENTA',
  esArquero: false,
  observaciones: null,
  talla: talla('M'),
  tallaShort: talla('S'),
  ...extra,
});

const lista = (prendas: Array<Record<string, unknown>>, grupo: Record<string, unknown> = {}): ListaCerrada => ({
  datos: {
    grupos: [
      {
        nombre: 'Sexto A',
        producto: { codigo: 'KIT', nombre: 'Kit completo' },
        corte: ENTALLADO,
        participantes: [{ nombrePersona: 'Juan Perez', prendas: prendas as never }],
        ...grupo,
      },
    ],
  },
});

describe('filasDeReferencia', () => {
  it('diferencia la tela del diseno de las excepciones de cada prenda y su short', () => {
    const tela = (atributoCodigo: string, etiqueta: string) => ({ atributoCodigo, valorCodigo: etiqueta.toUpperCase(), valorEtiqueta: etiqueta });
    const prendas = lista([prenda(), prenda({ excepciones: [tela('TELA', 'Win Fresh'), tela('TELA_SHORT', 'Puma')] })]);
    const diseno = { datos: { disenos: [{ id: 'dis_1', configuracion: [tela('TELA', 'Dry Fit'), tela('TELA_SHORT', 'Nova')] }] } };
    expect(filasDeReferencia(prendas, diseno, new Set(['KIT']))).toMatchObject([
      { tela: 'Dry Fit', telaEsExcepcion: false, telaShort: 'Nova', telaShortEsExcepcion: false },
      { tela: 'Win Fresh', telaEsExcepcion: true, telaShort: 'Puma', telaShortEsExcepcion: true },
    ]);
    expect(filasDeReferencia(prendas, diseno)[0].telaShort).toBeNull();
  });

  it('trae los datos de cada prenda de la versión cerrada', () => {
    const [fila] = filasDeReferencia(lista([prenda({ corte: ENTALLADO, corteEsExcepcion: false, esArquero: true, observaciones: 'Manga larga' })]));

    expect(fila).toEqual({
      grupoNombre: 'Sexto A',
      participanteNombre: 'Juan Perez',
      productoNombre: 'Kit completo',
      disenoNombre: 'Principal',
      tallaEtiqueta: 'M',
      tallaShortEtiqueta: 'S',
      numero: '10',
      nombreEnPrenda: 'PEREZ',
      genero: 'HOMBRE',
      esArquero: true,
      tipoPrenda: 'VENTA',
      tela: null,
      telaEsExcepcion: false,
      telaShort: null,
      telaShortEsExcepcion: false,
      corte: 'Entallado',
      corteEsExcepcion: false,
      observaciones: 'Manga larga',
    });
  });

  it('distingue las prendas de venta, regalo y muestra', () => {
    const filas = filasDeReferencia(lista([prenda({ tipoPrenda: 'VENTA' }), prenda({ tipoPrenda: 'OBSEQUIO', nombreEnPrenda: 'REGALO' }), prenda({ tipoPrenda: 'MUESTRA', nombreEnPrenda: 'MUESTRA' })]));

    expect(filas.map((fila) => fila.tipoPrenda).sort()).toEqual(['MUESTRA', 'OBSEQUIO', 'VENTA']);
  });

  it('usa el corte congelado en el cierre y marca la excepción', () => {
    const [fila] = filasDeReferencia(lista([prenda({ corte: VARON, corteEsExcepcion: true })]));

    expect([fila.corte, fila.corteEsExcepcion]).toEqual(['Varón', true]);
  });

  it('en un cierre antiguo deriva el corte de la excepción de la prenda', () => {
    const excepcion = [{ atributoCodigo: 'CORTE', valorCodigo: 'VARON', valorEtiqueta: 'Varón' }];
    const [fila] = filasDeReferencia(lista([prenda({ excepciones: excepcion })]));

    expect([fila.corte, fila.corteEsExcepcion]).toEqual(['Varón', true]);
  });

  it('en un cierre antiguo sin excepción usa el corte del grupo', () => {
    const [fila] = filasDeReferencia(lista([prenda()]));

    expect([fila.corte, fila.corteEsExcepcion]).toEqual(['Entallado', false]);
  });

  it('sin corte en el grupo ni en la prenda el corte queda vacío', () => {
    const [fila] = filasDeReferencia(lista([prenda()], { corte: null }));

    expect([fila.corte, fila.corteEsExcepcion]).toEqual([null, false]);
  });

  it('los datos que un cierre antiguo no guardó llegan como null', () => {
    const antigua: ListaCerrada = { datos: { grupos: [{ producto: { codigo: 'CAMISETA' }, participantes: [{ prendas: [{ diseno: null, excepciones: [] }] }] }] } };

    expect(filasDeReferencia(antigua)).toEqual([
      {
        grupoNombre: null,
        participanteNombre: null,
        productoNombre: null,
        disenoNombre: null,
        tallaEtiqueta: null,
        tallaShortEtiqueta: null,
        numero: null,
        nombreEnPrenda: null,
        genero: null,
        esArquero: false,
        tipoPrenda: null,
        tela: null,
        telaEsExcepcion: false,
        telaShort: null,
        telaShortEsExcepcion: false,
        corte: null,
        corteEsExcepcion: false,
        observaciones: null,
      },
    ]);
  });

  it('un nombre, número u observación en blanco llega como null', () => {
    const [fila] = filasDeReferencia(lista([prenda({ nombreEnPrenda: '  ', numero: '', observaciones: ' ' })]));

    expect([fila.nombreEnPrenda, fila.numero, fila.observaciones]).toEqual([null, null, null]);
  });

  it('ordena por diseño, talla y nombre', () => {
    const filas = filasDeReferencia(
      lista([
        prenda({ diseno: { id: 'b', nombre: 'Visitante' }, talla: talla('S'), nombreEnPrenda: 'ANA' }),
        prenda({ talla: talla('L'), nombreEnPrenda: 'ZOE' }),
        prenda({ talla: talla('S'), nombreEnPrenda: 'LUIS' }),
        prenda({ talla: talla('S'), nombreEnPrenda: 'BETO' }),
      ]),
    );

    expect(filas.map((fila) => [fila.disenoNombre, fila.tallaEtiqueta, fila.nombreEnPrenda])).toEqual([
      ['Principal', 'S', 'BETO'],
      ['Principal', 'S', 'LUIS'],
      ['Principal', 'L', 'ZOE'],
      ['Visitante', 'S', 'ANA'],
    ]);
  });

  it('una versión sin grupos no tiene filas', () => {
    expect(filasDeReferencia({})).toEqual([]);
  });
});

describe('PreparacionService.referencia', () => {
  function crearServicio(opciones: { aceptada?: boolean; existe?: boolean } = {}) {
    const { aceptada = true, existe = true } = opciones;
    const preparacion = {
      id: 'prep_1',
      pedidoId: 'ped_1',
      numero: 1,
      estado: 'BORRADOR',
      formato: 'PARTES',
      partes: [],
      detalles: [],
      versionBloqueListaId: 'vl9',
      versionBloqueDisenoId: 'vd9',
      versionBloqueLista: { id: 'vl9', numero: 3 },
      versionBloqueDiseno: { id: 'vd9', numero: 2 },
    };
    const cerrada = lista([prenda()]);
    const prisma: any = {
      preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(existe ? preparacion : null) },
      versionBloque: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'vl9', contenido: cerrada },
          { id: 'vd9', contenido: { datos: { disenos: [] } } },
        ]),
      },
      proforma: { findFirst: jest.fn().mockResolvedValue(aceptada ? { id: 'conf_1' } : null) },
      tipoProducto: { findMany: jest.fn().mockResolvedValue([]) },
      prenda: { findMany: jest.fn().mockRejectedValue(new Error('no debe leer las prendas vivas')) },
      participante: { findMany: jest.fn().mockRejectedValue(new Error('no debe leer los participantes vivos')) },
      grupo: { findMany: jest.fn().mockRejectedValue(new Error('no debe leer los grupos vivos')) },
    };
    return { prisma, servicio: new PreparacionService(prisma, new AuditoriaService(prisma), {} as any, {} as any) };
  }

  it('arma la lista desde las versiones cerradas y no consulta las prendas, participantes ni grupos vivos', async () => {
    const { prisma, servicio } = crearServicio();

    const respuesta = await servicio.referencia('prep_1');

    expect(respuesta.filas).toHaveLength(1);
    expect(respuesta.filas[0]).toMatchObject({ nombreEnPrenda: 'PEREZ', tallaEtiqueta: 'M', corte: 'Entallado' });
    expect(prisma.versionBloque.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['vl9', 'vd9'] } } }));
    expect(prisma.prenda.findMany).not.toHaveBeenCalled();
    expect(prisma.participante.findMany).not.toHaveBeenCalled();
    expect(prisma.grupo.findMany).not.toHaveBeenCalled();
  });

  it('informa los cierres de la preparación', async () => {
    const { servicio } = crearServicio();

    const respuesta = await servicio.referencia('prep_1');

    expect([respuesta.preparacionId, respuesta.cierreLista, respuesta.cierreDiseno]).toEqual(['prep_1', { id: 'vl9', numero: 3 }, { id: 'vd9', numero: 2 }]);
  });

  it('la fuente es ACEPTADA si esas versiones pertenecen a una confirmación con aceptación registrada', async () => {
    const { prisma, servicio } = crearServicio({ aceptada: true });

    expect((await servicio.referencia('prep_1')).fuente).toBe('ACEPTADA');
    expect(prisma.proforma.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ pedidoId: 'ped_1', tipo: 'CONFIRMACION', versionBloqueListaId: 'vl9', versionBloqueDisenoId: 'vd9', confirmadaEn: { not: null } }) }),
    );
  });

  it('la fuente es EN_CURSO si todavía no se aceptaron', async () => {
    const { servicio } = crearServicio({ aceptada: false });

    expect((await servicio.referencia('prep_1')).fuente).toBe('EN_CURSO');
  });

  it('una preparación inexistente responde 404', async () => {
    const { servicio } = crearServicio({ existe: false });

    await expect(servicio.referencia('nada')).rejects.toBeInstanceOf(NotFoundException);
  });
});
