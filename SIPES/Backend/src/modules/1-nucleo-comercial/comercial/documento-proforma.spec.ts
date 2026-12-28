import { armarDocumento, canalComun, EntradaDocumento } from './documento-proforma';

const empresa: EntradaDocumento['empresa'] = {
  razonSocial: 'Titular de prueba',
  numeroCuenta: '000-0000000',
  cci: '000 000 00000000000 00',
  telefono: '+51 900 000 000',
  instagram: '@prueba',
  servicioPorDefecto: 'Diseño y confección de camisetas personalizadas',
  tiempoEntrega: '7 días hábiles',
  inicioProyecto: 'Una vez confirmado el anticipo',
  igvPorcentaje: '18.00',
  igvIncluido: false,
};

function entradaN5(extra: Partial<EntradaDocumento> = {}): EntradaDocumento {
  return {
    version: 1,
    numeroCotizacion: 5,
    fecha: new Date('2026-09-11T15:00:00Z'),
    codigoPedido: 'SUB-000019',
    cliente: { nombre: 'Primera cuadrilla del señor de los Milagros de San Vicente de Cañete', documento: '20123456789' },
    items: [
      { tipo: 'PRODUCTO', descripcionCongelada: 'Camisetas', cantidad: 18, precioUnitario: '25.00', subtotal: '450.00', desglose: [{ etiqueta: 'S', cantidad: 1 }, { etiqueta: 'L', cantidad: 6 }, { etiqueta: 'XL', cantidad: 7 }, { etiqueta: 'XXL', cantidad: 4 }] },
      { tipo: 'RECARGO', descripcionCongelada: 'Tela Puma', cantidad: 18, precioUnitario: '5.00', subtotal: '90.00', desglose: null },
      { tipo: 'ADICIONAL', descripcionCongelada: 'Bordado', cantidad: 18, precioUnitario: '5.00', subtotal: '90.00', desglose: null },
      { tipo: 'RECARGO', descripcionCongelada: 'Recargo XL', cantidad: 7, precioUnitario: '3.00', subtotal: '21.00', desglose: null },
      { tipo: 'RECARGO', descripcionCongelada: 'Recargo XXL', cantidad: 4, precioUnitario: '6.00', subtotal: '24.00', desglose: null },
    ],
    subtotal: '675.00',
    porcentajeAdelanto: '50.00',
    montoAdelantoRequerido: '337.50',
    canalAprobacion: 'WHATSAPP',
    empresa,
    ...extra,
  };
}

describe('armarDocumento', () => {
  it('reproduce la proforma N°5: líneas con desglose, IGV sin incluir y total igual al subtotal', () => {
    const documento = armarDocumento(entradaN5());

    expect(documento.numeroCotizacion).toBe('05');
    expect(documento.fecha).toBe('2026-09-11');
    expect(documento.servicio).toBe('Diseño y confección de camisetas personalizadas');
    expect(documento.diseno).toEqual({ texto: 'Diseño según modelo aprobado por Whatsapp', canalAprobacion: 'WHATSAPP' });
    expect(documento.lineas.map((linea) => [linea.descripcion, linea.cantidad, linea.precioUnitario, linea.subtotal])).toEqual([
      ['Camisetas', 18, '25.00', '450.00'],
      ['Tela Puma', 18, '5.00', '90.00'],
      ['Bordado', 18, '5.00', '90.00'],
      ['Recargo XL', 7, '3.00', '21.00'],
      ['Recargo XXL', 4, '6.00', '24.00'],
    ]);
    expect(documento.lineas[0].desglose).toEqual([{ etiqueta: 'S', cantidad: 1 }, { etiqueta: 'L', cantidad: 6 }, { etiqueta: 'XL', cantidad: 7 }, { etiqueta: 'XXL', cantidad: 4 }]);
    expect(documento.lineas[1].desglose).toEqual([]);
    expect(documento.totales).toEqual({ subtotal: '675.00', igv: { incluido: false, porcentaje: '18.00' }, total: '675.00' });
    expect(documento.condiciones).toEqual({ porcentajeAdelanto: '50.00', porcentajeSaldo: '50.00', montoAdelanto: '337.50', montoSaldo: '337.50' });
    expect(documento.metodosPago).toEqual([{ titular: 'Titular de prueba', numeroCuenta: '000-0000000', cci: '000 000 00000000000 00' }]);
    expect(documento.entrega).toEqual({ tiempo: '7 días hábiles', inicio: 'Una vez confirmado el anticipo' });
    expect(documento.contacto).toEqual({ telefono: '+51 900 000 000', instagram: '@prueba' });
  });

  it('un borrador no tiene número de cotización', () => {
    expect(armarDocumento(entradaN5({ numeroCotizacion: null })).numeroCotizacion).toBeNull();
  });

  it('con un adelanto distinto del 50 % calcula el saldo restante', () => {
    const documento = armarDocumento(entradaN5({ porcentajeAdelanto: '80.00', montoAdelantoRequerido: '540.00' }));
    expect(documento.condiciones).toEqual({ porcentajeAdelanto: '80.00', porcentajeSaldo: '20.00', montoAdelanto: '540.00', montoSaldo: '135.00' });
  });

  it('usa la fecha de Lima y no la de UTC', () => {
    expect(armarDocumento(entradaN5({ fecha: new Date('2026-09-12T03:00:00Z') })).fecha).toBe('2026-09-11');
  });

  it('sin canal de aprobación el texto del diseño no menciona un canal', () => {
    const documento = armarDocumento(entradaN5({ canalAprobacion: null }));
    expect(documento.diseno).toEqual({ texto: 'Diseño según modelo aprobado', canalAprobacion: null });
  });
});

describe('canalComun', () => {
  it('devuelve el canal solo si todos los diseños aprobados lo comparten', () => {
    expect(canalComun(['WHATSAPP', 'WHATSAPP'])).toBe('WHATSAPP');
    expect(canalComun(['WHATSAPP', null, undefined])).toBe('WHATSAPP');
    expect(canalComun([null, undefined])).toBeNull();
    expect(canalComun([])).toBeNull();
  });
});
