import { armarConfirmacion, EntradaConfirmacion, GrupoDeLista, PrendaDeLista } from './documento-confirmacion';

function prenda(extra: Partial<PrendaDeLista> = {}): PrendaDeLista {
  return {
    tipoPrenda: 'VENTA',
    esArquero: false,
    nombreEnPrenda: 'WENDY',
    numero: '10',
    genero: 'MUJER',
    observaciones: null,
    talla: { codigo: 'S', etiqueta: 'S' },
    diseno: { id: 'dis_1', nombre: 'Diseño 1' },
    excepciones: [],
    ...extra,
  };
}

const conjunto = (prendas: PrendaDeLista[]): GrupoDeLista => ({
  producto: { codigo: 'CAMISETA_SHORT', nombre: 'Conjunto' },
  participantes: prendas.map((p) => ({ prendas: [p] })),
});
const camiseta = (prendas: PrendaDeLista[]): GrupoDeLista => ({
  producto: { codigo: 'CAMISETA', nombre: 'Camiseta' },
  participantes: prendas.map((p) => ({ prendas: [p] })),
});

function entrada(extra: Partial<EntradaConfirmacion> = {}): EntradaConfirmacion {
  return {
    version: 2,
    fecha: new Date('2026-11-07T15:00:00.000Z'),
    codigoPedido: 'SUB-000007',
    nombreProyecto: 'SAN JOSÉ',
    fechaEntrega: new Date('2026-12-06T12:00:00.000Z'),
    indicacionesCliente: '  Nombre atrás  ',
    observaciones: null,
    telaPedido: 'Win Fresh',
    cliente: { nombre: 'Colegio San José', documento: '20123456789' },
    items: [
      { tipo: 'PRODUCTO', descripcionCongelada: 'Conjunto', cantidad: 24, precioUnitario: '45', subtotal: '1080', desglose: [{ etiqueta: 'S', cantidad: 24 }] },
      { tipo: 'PRODUCTO', descripcionCongelada: 'Camiseta', cantidad: 11, precioUnitario: '25', subtotal: '275', desglose: null },
    ],
    subtotal: '1355',
    porcentajeAdelanto: '50',
    montoAdelantoRequerido: '677.5',
    pagado: '0',
    regalos: [],
    grupos: [conjunto([prenda()]), camiseta([prenda({ genero: 'HOMBRE', nombreEnPrenda: 'SAÚL', numero: null, observaciones: 'Profesor' })])],
    disenos: [{ id: 'dis_1', nombre: 'Diseño 1' }],
    configuraciones: [
      {
        id: 'dis_1',
        configuracion: [
          { atributoCodigo: 'TELA', valorCodigo: 'WIN_FRESH', valorEtiqueta: 'Win Fresh' },
          { atributoCodigo: 'CUELLO', valorCodigo: 'REDONDO', valorEtiqueta: 'Redondo' },
        ],
        versionAprobada: { canalAprobacion: 'WHATSAPP' },
      },
    ],
    entrega: { modalidad: null, persona: 'Saúl Perez', telefono: null, lugar: null, provincia: null, distrito: null },
    ...extra,
  };
}

describe('armarConfirmacion', () => {
  it('lista los regalos acordados por tipo y cantidad, y deja fuera lo que no se reconoce', () => {
    const documento = armarConfirmacion(
      entrada({ regalos: [{ tipo: 'CAMISETA', cantidad: 2 }, { tipo: 'BANDEROLA', cantidad: 1 }, { tipo: 'LLAVERO', cantidad: 1 }, { tipo: 'CINTA_CAPITAN', cantidad: 0 }] }),
    );

    expect(documento.regalos).toEqual([
      { tipo: 'CAMISETA', nombre: 'Camiseta', cantidad: 2 },
      { tipo: 'BANDEROLA', nombre: 'Banderola', cantidad: 1 },
    ]);
  });

  it('sin regalos acordados la lista de regalos queda vacía', () => {
    expect(armarConfirmacion(entrada()).regalos).toEqual([]);
  });

  it('distingue el adelanto requerido de los pagos realmente recibidos', () => {
    const sinPagos = armarConfirmacion(entrada()).precios;
    expect(sinPagos).toMatchObject({ inicial: '677.50', pagado: '0.00', adelantoPendiente: '677.50', saldoPorPagar: '1355.00', excedente: '0.00' });

    const conPagoParcial = armarConfirmacion(entrada({ pagado: '500' })).precios;
    expect(conPagoParcial).toMatchObject({ pagado: '500.00', adelantoPendiente: '177.50', saldoPorPagar: '855.00', excedente: '0.00' });
  });

  it('si lo pagado cubre el adelanto no queda adelanto pendiente y el resto cuenta a favor del saldo', () => {
    const precios = armarConfirmacion(entrada({ pagado: '900' })).precios;

    expect(precios).toMatchObject({ inicial: '677.50', adelantoPendiente: '0.00', saldoPorPagar: '455.00', excedente: '0.00' });
  });

  it('si lo pagado supera el total informa el excedente', () => {
    const precios = armarConfirmacion(entrada({ pagado: '1400' })).precios;

    expect(precios).toMatchObject({ saldoPorPagar: '0.00', excedente: '45.00' });
  });

  it('titula con el proyecto y calcula el inicial y el saldo', () => {
    const documento = armarConfirmacion(entrada());

    expect(documento.titulo).toBe('CONFIRMACIÓN PEDIDO - SAN JOSÉ');
    expect(documento.precios).toMatchObject({ total: '1355.00', porcentajeAdelanto: '50.00', inicial: '677.50', saldo: '677.50' });
    expect(documento.fechaEntrega).toBe('2026-12-06');
    expect(documento.detalles).toEqual({ tela: 'Win Fresh', cuello: 'Redondo', corte: null, diseno: 'Diseño según modelo aprobado por Whatsapp' });
    expect(documento.indicacionesCliente).toBe('Nombre atrás');
  });

  it('sin proyecto titula con el código del pedido', () => {
    expect(armarConfirmacion(entrada({ nombreProyecto: null })).titulo).toBe('CONFIRMACIÓN PEDIDO - SUB-000007');
  });

  it('ejemplo del acuerdo: 13 contratadas y una de regalo son 13 de venta, 1 de regalo y 14 por preparar', () => {
    const grupo: GrupoDeLista = { ...conjunto([...Array.from({ length: 13 }, () => prenda()), prenda({ tipoPrenda: 'OBSEQUIO' })]), cantidadContratada: 13 };

    const documento = armarConfirmacion(entrada({ grupos: [grupo] }));

    expect(documento.cantidad.totales).toEqual({ contratadas: 13, ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
  });

  it('suma la cantidad contratada de todos los grupos', () => {
    const uno: GrupoDeLista = { ...conjunto([prenda(), prenda()]), cantidadContratada: 2 };
    const otro: GrupoDeLista = { ...conjunto([prenda()]), cantidadContratada: 3 };

    const documento = armarConfirmacion(entrada({ grupos: [uno, otro] }));

    expect(documento.cantidad.totales).toMatchObject({ contratadas: 5, ventas: 3, totalAPreparar: 3 });
  });

  it('un cierre sin la cantidad contratada de algún grupo no inventa los totales', () => {
    const sinContratada = conjunto([prenda()]);

    expect(armarConfirmacion(entrada({ grupos: [sinContratada] })).cantidad.totales).toBeUndefined();
  });

  it('resume la cantidad por producto, arquero con manga corta y regalo', () => {
    const mangaCorta = { atributoCodigo: 'MANGA', valorCodigo: 'CORTA', valorEtiqueta: 'Corta' };
    const documento = armarConfirmacion(
      entrada({
        grupos: [
          conjunto([prenda(), prenda(), prenda({ esArquero: true, excepciones: [mangaCorta] }), prenda({ esArquero: true })]),
          camiseta([prenda({ tipoPrenda: 'OBSEQUIO' }), prenda({ tipoPrenda: 'OBSEQUIO' })]),
        ],
      }),
    );

    expect(documento.cantidad.detalle).toEqual([
      { descripcion: 'Conjunto', cantidad: 2 },
      { descripcion: 'Conjunto de arquero manga corta', cantidad: 1 },
      { descripcion: 'Conjunto de arquero', cantidad: 1 },
      { descripcion: 'Camiseta de regalo', cantidad: 2 },
    ]);
    expect(documento.cantidad.texto).toBe('2 x Conjunto + 1 x Conjunto de arquero manga corta + 1 x Conjunto de arquero + 2 x Camiseta de regalo');
  });

  it('la manga corta también puede venir de la configuración del diseño', () => {
    const documento = armarConfirmacion(
      entrada({
        grupos: [conjunto([prenda({ esArquero: true })])],
        configuraciones: [{ id: 'dis_1', configuracion: [{ atributoCodigo: 'MANGA', valorCodigo: 'CORTA', valorEtiqueta: 'Corta' }] }],
      }),
    );

    expect(documento.listaNominal[0].filas[0].prenda).toBe('CONJUNTO ARQUERO (Manga corta)');
  });

  it('arma una tabla nominal por diseño con dama o caballero, la observación entre paréntesis y "-" sin número', () => {
    const documento = armarConfirmacion(
      entrada({
        grupos: [
          camiseta([
            prenda({ nombreEnPrenda: 'WENDY', genero: 'MUJER' }),
            prenda({ nombreEnPrenda: 'SAÚL', genero: 'HOMBRE', numero: null, observaciones: 'Profesor', talla: { codigo: 'M', etiqueta: 'M' } }),
            prenda({ nombreEnPrenda: 'ALEX', genero: 'SIN_ESPECIFICAR', diseno: { id: 'dis_2', nombre: 'Diseño 2' } }),
          ]),
        ],
        disenos: [{ id: 'dis_1', nombre: 'Diseño 1' }, { id: 'dis_2', nombre: 'Diseño 2' }],
      }),
    );

    expect(documento.listaNominal.map((bloque) => bloque.disenoNombre)).toEqual(['Diseño 1', 'Diseño 2']);
    expect(documento.listaNominal[0].filas).toEqual([
      { talla: 'S', nombre: 'WENDY', numero: '10', prenda: 'CAMISETA', genero: 'DAMA', corte: null, corteEsExcepcion: false },
      { talla: 'M', nombre: 'SAÚL', numero: '-', prenda: 'CAMISETA (Profesor)', genero: 'CABALLERO', corte: null, corteEsExcepcion: false },
    ]);
    expect(documento.listaNominal[1].filas[0].genero).toBeNull();
    expect(documento.grupos[0].filas.map(({ nombre, disenoId }) => ({ nombre, disenoId }))).toEqual([
      { nombre: 'ALEX', disenoId: 'dis_2' },
      { nombre: 'WENDY', disenoId: 'dis_1' },
      { nombre: 'SAÚL', disenoId: 'dis_1' },
    ]);
  });

  it('ordena las filas por talla: numéricas, luego letras', () => {
    const documento = armarConfirmacion(
      entrada({
        grupos: [
          camiseta([
            prenda({ nombreEnPrenda: 'A', talla: { codigo: 'L', etiqueta: 'L' } }),
            prenda({ nombreEnPrenda: 'B', talla: { codigo: '14', etiqueta: '14' } }),
            prenda({ nombreEnPrenda: 'C', talla: { codigo: 'S', etiqueta: 'S' } }),
          ]),
        ],
      }),
    );

    expect(documento.listaNominal[0].filas.map((fila) => fila.talla)).toEqual(['14', 'S', 'L']);
  });

  it('un bloque por grupo con su corte, su diseño con la versión aprobada y sus filas', () => {
    const varon = { ...camiseta([prenda({ nombreEnPrenda: 'SAÚL', genero: 'HOMBRE', diseno: { id: 'dis_1', nombre: 'Diseño varón' } })]), id: 'g1', nombre: 'Varones', corte: { codigo: 'VARON', etiqueta: 'Varón' } };
    const mujer = { ...camiseta([prenda({ nombreEnPrenda: 'WENDY', diseno: { id: 'dis_2', nombre: 'Diseño mujer' } })]), id: 'g2', nombre: 'Mujeres', corte: { codigo: 'ENTALLADO', etiqueta: 'Entallado' } };
    const documento = armarConfirmacion(
      entrada({
        grupos: [varon, mujer],
        disenos: [{ id: 'dis_1', nombre: 'Diseño varón' }, { id: 'dis_2', nombre: 'Diseño mujer' }],
        configuraciones: [
          { id: 'dis_1', configuracion: [], versionAprobada: { id: 'ver_1', numero: 3, canalAprobacion: 'WHATSAPP' } },
          { id: 'dis_2', configuracion: [], versionAprobada: { id: 'ver_2', numero: 1, canalAprobacion: 'WHATSAPP' } },
        ],
      }),
    );

    expect(documento.detalles.corte).toBe('Varón/Entallado');
    expect(documento.grupos).toHaveLength(2);
    expect(documento.grupos[0]).toMatchObject({
      grupoId: 'g1',
      nombre: 'Varones',
      corte: { codigo: 'VARON', etiqueta: 'Varón' },
      disenos: [{ disenoId: 'dis_1', nombre: 'Diseño varón', versionId: 'ver_1', versionNumero: 3 }],
    });
    expect(documento.grupos[0].filas.map((fila) => fila.nombre)).toEqual(['SAÚL']);
    expect(documento.grupos[1]).toMatchObject({ corte: { codigo: 'ENTALLADO', etiqueta: 'Entallado' }, disenos: [{ disenoId: 'dis_2', versionId: 'ver_2' }] });
  });

  describe('corte efectivo de cada prenda', () => {
    const entallado = { codigo: 'ENTALLADO', etiqueta: 'Entallado' };
    const excepcionVaron = { atributoCodigo: 'CORTE', valorCodigo: 'VARON', valorEtiqueta: 'Varón' };
    const grupoConCorte = (prendas: PrendaDeLista[]): GrupoDeLista => ({ ...camiseta(prendas), corte: entallado });
    const filasDe = (grupo: GrupoDeLista) => armarConfirmacion(entrada({ grupos: [grupo] })).listaNominal[0].filas;

    it('por defecto cada prenda muestra el corte de su grupo', () => {
      const filas = filasDe(grupoConCorte([prenda({ nombreEnPrenda: 'ANA' }), prenda({ nombreEnPrenda: 'BEA' })]));

      expect(filas.map((fila) => [fila.corte, fila.corteEsExcepcion])).toEqual([['Entallado', false], ['Entallado', false]]);
    });

    it('una prenda con excepción de corte muestra esa excepción y se marca como excepción', () => {
      const filas = filasDe(grupoConCorte([prenda({ nombreEnPrenda: 'ANA' }), prenda({ nombreEnPrenda: 'BEA', excepciones: [excepcionVaron] })]));

      expect(filas.find((fila) => fila.nombre === 'ANA')).toMatchObject({ corte: 'Entallado', corteEsExcepcion: false });
      expect(filas.find((fila) => fila.nombre === 'BEA')).toMatchObject({ corte: 'Varón', corteEsExcepcion: true });
    });

    it('usa el corte congelado en el cierre de la Lista aunque las excepciones digan otra cosa', () => {
      const congelada = prenda({ nombreEnPrenda: 'ANA', corte: { codigo: 'RECTO', etiqueta: 'Recto' }, corteEsExcepcion: true, excepciones: [] });

      expect(filasDe(grupoConCorte([congelada]))[0]).toMatchObject({ corte: 'Recto', corteEsExcepcion: true });
    });

    it('una prenda sin corte congelado ni excepción de un cierre anterior toma el del grupo', () => {
      const antigua = prenda({ nombreEnPrenda: 'ANA' });
      delete (antigua as { corte?: unknown }).corte;

      expect(filasDe(grupoConCorte([antigua]))[0]).toMatchObject({ corte: 'Entallado', corteEsExcepcion: false });
    });

    it('la fila por grupo también lleva el corte efectivo de cada prenda', () => {
      const documento = armarConfirmacion(entrada({ grupos: [grupoConCorte([prenda({ excepciones: [excepcionVaron] })])] }));

      expect(documento.grupos?.[0].filas[0]).toMatchObject({ corte: 'Varón', corteEsExcepcion: true });
    });

    it('el corte general del documento incluye las excepciones de las prendas', () => {
      const documento = armarConfirmacion(entrada({ grupos: [grupoConCorte([prenda(), prenda({ excepciones: [excepcionVaron] })])] }));

      expect(documento.detalles.corte).toBe('Entallado/Varón');
    });
  });

  it('un cierre sin corte ni versión aprobada sale con corte nulo y sin versión, sin romper', () => {
    const documento = armarConfirmacion(entrada({ grupos: [camiseta([prenda()])], configuraciones: [{ id: 'dis_1', configuracion: [] }] }));

    expect(documento.detalles.corte).toBeNull();
    expect(documento.grupos[0]).toMatchObject({ corte: null, nombre: 'Camiseta 1', disenos: [{ disenoId: 'dis_1', versionId: null, versionNumero: null }] });
  });

  it('una talla sin etiqueta en el snapshot usa el código y, sin ninguno, un guion', () => {
    const documento = armarConfirmacion(
      entrada({
        grupos: [
          camiseta([
            prenda({ nombreEnPrenda: 'A', talla: { codigo: 'XL' } as PrendaDeLista['talla'] }),
            prenda({ nombreEnPrenda: 'B', talla: {} as PrendaDeLista['talla'] }),
            prenda({ nombreEnPrenda: 'C', talla: null }),
          ]),
        ],
      }),
    );

    expect(documento.listaNominal[0].filas.map((fila) => fila.talla).sort()).toEqual(['-', '-', 'XL']);
    expect(documento.grupos[0].filas).toHaveLength(3);
  });

  it('los datos de entrega vacíos salen vacíos y no impiden armar el documento', () => {
    const documento = armarConfirmacion(entrada());

    expect(documento.entrega).toEqual({ modalidad: null, persona: 'Saúl Perez', telefono: null, lugar: null, provincia: null, distrito: null });
  });
});
