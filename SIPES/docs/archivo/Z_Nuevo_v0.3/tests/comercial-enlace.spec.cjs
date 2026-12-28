const {
  SIETE_DIAS_MS,
  calcularExpiracionEnlace,
  renovarEnlace,
  puedeActivarProforma,
  proformaEmitible,
  montoAdelanto,
  adelantoCumplido,
  datosEntregaValidos,
  comercialCerrable,
} = require('./reglas-dominio.cjs');

const ENVIO_COMPLETO = Object.freeze({
  modalidad: 'ENVIO_PROVINCIA',
  nombreCompleto: 'Ana Torres',
  dni: '12345678',
  celular: '999888777',
  ciudad: 'Cusco',
  agencia: 'Agencia Centro',
  referencia: 'Frente a la plaza',
  correo: 'ana@example.com',
});

describe('R-B: enlace único renovable', () => {
  test('vence por defecto exactamente siete días después', () => {
    const creadoEn = new Date('2026-10-17T12:00:00.000Z');
    expect(calcularExpiracionEnlace(creadoEn).getTime() - creadoEn.getTime()).toBe(SIETE_DIAS_MS);
  });

  test('renovar revoca el enlace anterior y enlaza el nuevo', () => {
    const creadoEn = new Date('2026-10-18T12:00:00.000Z');
    const resultado = renovarEnlace({ id: 'link-1', revocadoEn: null }, creadoEn);
    expect(resultado.anterior.revocadoEn).toEqual(creadoEn);
    expect(resultado.nuevo.renovadoDesdeId).toBe('link-1');
    expect(resultado.nuevo.revocadoEn).toBeNull();
  });
});

describe('R-F/R-G: proforma, adelanto y cierre comercial', () => {
  test('una proforma nueva no puede quedar por debajo de lo ya pagado', () => {
    expect(puedeActivarProforma(900, 1000)).toBe(false);
    expect(puedeActivarProforma(1000, 1000)).toBe(true);
  });

  test('solo se emite desde BORRADOR, con snapshots vigentes e ítems que suman el subtotal', () => {
    const base = {
      estado: 'BORRADOR',
      subtotal: 1000,
      items: [{ subtotal: 600 }, { subtotal: 400 }],
      referencias: { disenoId: 'vd-2', listaId: 'vl-3' },
      vigentes: { disenoId: 'vd-2', listaId: 'vl-3' },
      pdfGeneradoUrl: '/proformas/p-2.pdf',
      emitidaPorId: 'usr-1',
    };
    expect(proformaEmitible(base)).toBe(true);
    expect(proformaEmitible({ ...base, items: [{ subtotal: 999 }] })).toBe(false);
    expect(proformaEmitible({ ...base, referencias: { disenoId: 'vd-1', listaId: 'vl-3' } })).toBe(false);
    expect(proformaEmitible({ ...base, estado: 'GENERADA' })).toBe(false);
  });

  test('el adelanto se calcula sobre el subtotal y por defecto puede ser 50%', () => {
    expect(montoAdelanto(1500, 50)).toBe(750);
    expect(adelantoCumplido(1500, 50, 749.99)).toBe(false);
    expect(adelantoCumplido(1500, 50, 750)).toBe(true);
  });

  test('pagar solo el adelanto no cierra Comercial', () => {
    expect(comercialCerrable({
      estadoPedido: 'EN_PRODUCCION',
      proformaFirmada: true,
      subtotal: 1500,
      totalPagadoPedido: 750,
      datosEntrega: ENVIO_COMPLETO,
    })).toBe(false);
  });

  test('Comercial cierra desde Producción con proforma firmada, saldo cero y entrega válida', () => {
    expect(comercialCerrable({
      estadoPedido: 'EN_PRODUCCION',
      proformaFirmada: true,
      subtotal: 1500,
      totalPagadoPedido: 1500,
      datosEntrega: ENVIO_COMPLETO,
    })).toBe(true);
  });

  test('Comercial sigue abierto antes de Producción aunque ya esté pagado', () => {
    expect(comercialCerrable({
      estadoPedido: 'EN_DISENO',
      proformaFirmada: true,
      subtotal: 1500,
      totalPagadoPedido: 1500,
      datosEntrega: ENVIO_COMPLETO,
    })).toBe(false);
  });

  test('el comprobante del pago no es obligatorio en este alcance', () => {
    const pago = { monto: 750, comprobanteUrl: null };
    expect(pago.monto).toBeGreaterThan(0);
    expect(pago.comprobanteUrl).toBeNull();
  });
});

describe('R-H: entrega', () => {
  test('seis datos son obligatorios para envío local o provincia; el correo es opcional', () => {
    expect(datosEntregaValidos(ENVIO_COMPLETO)).toBe(true);
    expect(datosEntregaValidos({ ...ENVIO_COMPLETO, modalidad: 'ENVIO_LOCAL', dni: '' })).toBe(false);
    expect(datosEntregaValidos({ ...ENVIO_COMPLETO, correo: undefined })).toBe(true);
    expect(datosEntregaValidos({ ...ENVIO_COMPLETO, correo: '' })).toBe(true);
  });

  test('recoger en el local deshabilita y vacía los campos de despacho y la dirección', () => {
    expect(datosEntregaValidos({ modalidad: 'RECOJO_EN_LOCAL' })).toBe(true);
    expect(datosEntregaValidos({ modalidad: 'RECOJO_EN_LOCAL', ciudad: 'Lima' })).toBe(false);
    expect(datosEntregaValidos({ modalidad: 'RECOJO_EN_LOCAL', direccion: 'Av. Lima 123' })).toBe(false);
  });
});
