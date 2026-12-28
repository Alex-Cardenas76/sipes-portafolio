import { GrupoRespuesta } from './grupo.respuesta';

const ahora = new Date('2026-11-11T10:00:00Z');

function prenda(id: string, tipoPrenda: string) {
  return {
    id,
    participanteId: 'par_1',
    grupoId: 'gru_1',
    tipoProductoId: 'tp_1',
    tallaId: 'ta_1',
    tallaShortId: null,
    disenoId: 'dis_1',
    nombreEnPrenda: 'ANA',
    numero: '7',
    genero: 'MUJER',
    tipoPrenda,
    esArquero: false,
    politicaNumeracion: 'LIBRE',
    observaciones: null,
    creadoEn: ahora,
    talla: { codigo: 'M', etiqueta: 'M' },
    tallaShort: null,
    diseno: { nombre: 'Diseño 1', tipoJugador: 'JUGADOR', activo: true },
    excepciones: [],
    personalizaciones: [],
  };
}

function grupo(prendas: Array<ReturnType<typeof prenda>>) {
  return {
    id: 'gru_1',
    pedidoId: 'ped_1',
    nombre: 'Jugadores',
    tipoProductoId: 'tp_1',
    cantidadContratada: 13,
    politicaNumeracion: 'LIBRE',
    observaciones: null,
    justificacionDiferenciaCantidad: null,
    corteValorId: 'cor_1',
    corteValor: { codigo: 'VARON', etiqueta: 'Varón' },
    tipoProducto: { codigo: 'CAMISETA', nombre: 'Camiseta', activo: true, cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 },
    participantes: [{ id: 'par_1', grupoId: 'gru_1', nombrePersona: 'Ana', creadoEn: ahora, prendas }],
    _count: { prendas: prendas.length, participantes: 1 },
  } as never;
}

describe('GrupoRespuesta: conteo de prendas', () => {
  it('distingue las ventas, los regalos y lo que se prepara', () => {
    const prendas = [...Array.from({ length: 13 }, (_, i) => prenda(`v${i}`, 'VENTA')), prenda('r1', 'OBSEQUIO')];

    const { conteo, cantidadContratada } = GrupoRespuesta.desde(grupo(prendas));

    expect(cantidadContratada).toBe(13);
    expect(conteo).toEqual({ participantes: 1, prendas: 14, ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
  });

  it('las muestras se cuentan aparte y entran en lo que se prepara', () => {
    const { conteo } = GrupoRespuesta.desde(grupo([prenda('v1', 'VENTA'), prenda('m1', 'MUESTRA')]));

    expect(conteo).toMatchObject({ ventas: 1, regalos: 0, muestras: 1, totalAPreparar: 2, prendas: 2 });
  });

  it('un grupo sin prendas tiene todo en cero', () => {
    expect(GrupoRespuesta.desde(grupo([])).conteo).toEqual({ participantes: 1, prendas: 0, ventas: 0, regalos: 0, muestras: 0, totalAPreparar: 0 });
  });
});
