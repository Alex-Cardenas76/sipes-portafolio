import { EstadoPedido } from '@prisma/client';
import { esRetrocesoPorReapertura, esTerminal, puedeCancelarse, transicionValida } from './estado-pedido.transitions';

describe('R-A06 · avance normal sin saltar etapas', () => {
  const avance: [EstadoPedido, EstadoPedido][] = [
    [EstadoPedido.BORRADOR, EstadoPedido.EN_CONFIGURACION],
    [EstadoPedido.EN_CONFIGURACION, EstadoPedido.EN_RECOLECCION],
    [EstadoPedido.EN_RECOLECCION, EstadoPedido.EN_REVISION],
    [EstadoPedido.EN_REVISION, EstadoPedido.EN_DISENO],
    [EstadoPedido.EN_DISENO, EstadoPedido.COLA_PRODUCCION],
    [EstadoPedido.COLA_PRODUCCION, EstadoPedido.EN_PRODUCCION],
    [EstadoPedido.EN_PRODUCCION, EstadoPedido.LISTO_PARA_ENTREGA],
    [EstadoPedido.LISTO_PARA_ENTREGA, EstadoPedido.ENTREGADO],
  ];

  it.each(avance)('permite %s -> %s', (desde, hacia) => {
    expect(transicionValida(desde, hacia)).toBe(true);
  });

  it('rechaza saltar etapas', () => {
    expect(transicionValida(EstadoPedido.BORRADOR, EstadoPedido.EN_RECOLECCION)).toBe(false);
    expect(transicionValida(EstadoPedido.EN_REVISION, EstadoPedido.COLA_PRODUCCION)).toBe(false);
    expect(transicionValida(EstadoPedido.COLA_PRODUCCION, EstadoPedido.LISTO_PARA_ENTREGA)).toBe(false);
  });

  it('desde EN_DISENO solo se avanza a la cola o se retrocede por una reapertura', () => {
    expect(transicionValida(EstadoPedido.EN_DISENO, EstadoPedido.COLA_PRODUCCION)).toBe(true);
    expect(transicionValida(EstadoPedido.EN_DISENO, EstadoPedido.EN_RECOLECCION)).toBe(true);
    expect(transicionValida(EstadoPedido.EN_DISENO, EstadoPedido.EN_REVISION)).toBe(false);
  });

  it('rechaza retroceder fuera de una reapertura', () => {
    expect(transicionValida(EstadoPedido.COLA_PRODUCCION, EstadoPedido.EN_DISENO)).toBe(false);
    expect(transicionValida(EstadoPedido.EN_PRODUCCION, EstadoPedido.COLA_PRODUCCION)).toBe(false);
    expect(transicionValida(EstadoPedido.LISTO_PARA_ENTREGA, EstadoPedido.EN_PRODUCCION)).toBe(false);
  });
});

describe('R-A07 / R-A08 · retrocesos por reapertura', () => {
  it('EN_REVISION y EN_DISENO vuelven a EN_RECOLECCION al reabrir', () => {
    expect(esRetrocesoPorReapertura(EstadoPedido.EN_REVISION, EstadoPedido.EN_RECOLECCION)).toBe(true);
    expect(esRetrocesoPorReapertura(EstadoPedido.EN_DISENO, EstadoPedido.EN_RECOLECCION)).toBe(true);
    expect(esRetrocesoPorReapertura(EstadoPedido.COLA_PRODUCCION, EstadoPedido.EN_RECOLECCION)).toBe(false);
    expect(esRetrocesoPorReapertura(EstadoPedido.COLA_PRODUCCION, EstadoPedido.EN_DISENO)).toBe(false);
  });

  it('ningún otro retroceso es una reapertura', () => {
    expect(esRetrocesoPorReapertura(EstadoPedido.EN_PRODUCCION, EstadoPedido.COLA_PRODUCCION)).toBe(false);
    expect(esRetrocesoPorReapertura(EstadoPedido.EN_DISENO, EstadoPedido.EN_REVISION)).toBe(false);
  });
});

describe('R-A11 / R-B06 · terminales y cancelación', () => {
  it('ENTREGADO y CANCELADO son terminales y no tienen salida', () => {
    expect(esTerminal(EstadoPedido.ENTREGADO)).toBe(true);
    expect(esTerminal(EstadoPedido.CANCELADO)).toBe(true);
    expect(esTerminal(EstadoPedido.EN_DISENO)).toBe(false);
    expect(transicionValida(EstadoPedido.CANCELADO, EstadoPedido.BORRADOR)).toBe(false);
    expect(transicionValida(EstadoPedido.ENTREGADO, EstadoPedido.CANCELADO)).toBe(false);
  });

  it('solo se cancela hasta EN_REVISION', () => {
    expect(puedeCancelarse(EstadoPedido.BORRADOR)).toBe(true);
    expect(puedeCancelarse(EstadoPedido.EN_REVISION)).toBe(true);
    expect(puedeCancelarse(EstadoPedido.EN_DISENO)).toBe(false);
    expect(puedeCancelarse(EstadoPedido.EN_PRODUCCION)).toBe(false);
  });
});
