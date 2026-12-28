import { Prisma } from '@prisma/client';
import { CostosConDetalle } from './costos-comun';
import { AVISO_COSTOS_RECALCULADOS, CostosPedidoRespuesta } from './dto/costos.respuesta';

const Decimal = Prisma.Decimal;

function fila(sobrescribir: Record<string, unknown> = {}) {
  return {
    id: 'cos_2',
    pedidoId: 'ped_1',
    version: 2,
    estado: 'BORRADOR',
    versionBloqueDiseno: { id: 'vd1', numero: 1 },
    versionBloqueLista: { id: 'vl2', numero: 2 },
    subtotal: new Decimal(450),
    porcentajeAdelanto: new Decimal(50),
    montoAdelantoRequerido: new Decimal(225),
    advertencias: ['Falta tarifa'],
    reemplazaAId: 'cos_1',
    creadoPor: null,
    creadoEn: new Date('2026-11-11T10:00:00Z'),
    confirmadoPor: null,
    confirmadoEn: null,
    items: [
      {
        id: 'i1',
        origen: 'SISTEMA',
        tipo: 'PRODUCTO',
        descripcion: 'Camiseta',
        cantidad: 10,
        precioCalculado: new Decimal(50),
        precioUnitario: new Decimal(45),
        subtotal: new Decimal(450),
        tarifaId: null,
        desglose: null,
        orden: 0,
        pendienteRevision: true,
        precioAnterior: new Decimal(45),
        motivo: 'Volumen',
        modificadoPor: { nombre: 'Ana' },
        modificadoEn: new Date('2026-11-01T10:00:00Z'),
      },
    ],
    ...sobrescribir,
  } as unknown as CostosConDetalle;
}

describe('CostosPedidoRespuesta', () => {
  it('avisa a Recepción mientras una versión recalculada tras una reapertura sigue en BORRADOR', () => {
    expect(CostosPedidoRespuesta.desde(fila()).aviso).toBe(AVISO_COSTOS_RECALCULADOS);
  });

  it('no avisa en la primera versión ni cuando ya está confirmada', () => {
    expect(CostosPedidoRespuesta.desde(fila({ reemplazaAId: null })).aviso).toBeNull();
    expect(CostosPedidoRespuesta.desde(fila({ estado: 'CONFIRMADO' })).aviso).toBeNull();
  });

  it('una versión calculada por el sistema no tiene autor', () => {
    expect(CostosPedidoRespuesta.desde(fila()).creadoPorNombre).toBeNull();
  });

  it('indica que requiere revisión y muestra el precio calculado junto al acordado y al anterior', () => {
    const respuesta = CostosPedidoRespuesta.desde(fila());

    expect(respuesta.requiereRevision).toBe(true);
    expect(respuesta.items[0]).toMatchObject({
      pendienteRevision: true,
      precioCalculado: '50.00',
      precioUnitario: '45.00',
      precioAnterior: '45.00',
      modificadoPorNombre: 'Ana',
    });
  });

  it('no requiere revisión cuando ningún ajuste está pendiente', () => {
    const base = fila();
    const sinPendientes = fila({ items: [{ ...base.items[0], pendienteRevision: false }] });

    expect(CostosPedidoRespuesta.desde(sinPendientes).requiereRevision).toBe(false);
  });
});
