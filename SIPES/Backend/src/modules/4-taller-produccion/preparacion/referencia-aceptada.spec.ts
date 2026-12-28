import { cortesUsados, disenosUsados, DisenoCerrado, ListaCerrada, telasDeLaVersion, TelaReferencia } from './referencia-aceptada';

const win: TelaReferencia = { id: 'tela_win', codigo: 'WIN_FRESH', etiqueta: 'Win Fresh' };
const nova: TelaReferencia = { id: 'tela_nova', codigo: 'NOVA', etiqueta: 'Nova' };
const puma: TelaReferencia = { id: 'tela_puma', codigo: 'PUMA', etiqueta: 'Puma' };
const catalogo = [win, nova, puma];

const valor = (atributoCodigo: string, tela: TelaReferencia) => ({ atributoCodigo, valorId: tela.id, valorCodigo: tela.codigo, valorEtiqueta: tela.etiqueta });
const prenda = (extra: Record<string, unknown> = {}) => ({ diseno: { id: 'dis_1', nombre: 'Principal' }, excepciones: [] as ReturnType<typeof valor>[], ...extra });
const grupo = (codigo: string, prendas: ReturnType<typeof prenda>[], extra: Record<string, unknown> = {}) => ({
  producto: { codigo },
  participantes: prendas.map((item) => ({ prendas: [item] })),
  ...extra,
});
const lista = (grupos: ReturnType<typeof grupo>[], telaPedido: { codigo: string; etiqueta: string } | null = null): ListaCerrada => ({ datos: { grupos, telaPedido } });
const diseno = (...configuracion: ReturnType<typeof valor>[]): DisenoCerrado => ({ datos: { disenos: [{ id: 'dis_1', configuracion }] } });

describe('telasDeLaVersion', () => {
  it('toma la tela de la configuración del diseño cerrado', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda()])]), diseno(valor('TELA', win)), new Set(), catalogo);

    expect(telas).toEqual([win]);
  });

  it('una excepción de la prenda reemplaza la tela del diseño', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda({ excepciones: [valor('TELA', puma)] })])]), diseno(valor('TELA', win)), new Set(), catalogo);

    expect(telas).toEqual([puma]);
  });

  it('sin tela en la prenda ni en el diseño usa la tela del pedido de la versión cerrada', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda()])], { codigo: 'PUMA', etiqueta: 'Puma' }), diseno(), new Set(), catalogo);

    expect(telas).toEqual([puma]);
  });

  it('un producto con short suma también la tela del short', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA_SHORT', [prenda()])]), diseno(valor('TELA', win), valor('TELA_SHORT', nova)), new Set(['CAMISETA_SHORT']), catalogo);

    expect(telas).toEqual([nova, win]);
  });

  it('un producto sin short ignora la tela del short', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda()])]), diseno(valor('TELA', win), valor('TELA_SHORT', nova)), new Set(), catalogo);

    expect(telas).toEqual([win]);
  });

  it('la tela del pedido solo vale para la tela principal, no para la del short', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA_SHORT', [prenda()])], { codigo: 'PUMA', etiqueta: 'Puma' }), diseno(), new Set(['CAMISETA_SHORT']), catalogo);

    expect(telas).toEqual([puma]);
  });

  it('ignora las prendas sin diseño y no repite las telas', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda({ diseno: null }), prenda(), prenda()])]), diseno(valor('TELA', win)), new Set(), catalogo);

    expect(telas).toEqual([win]);
  });

  it('reconoce la tela del catálogo aunque el código venga en otra caja', () => {
    const minuscula = { atributoCodigo: 'tela', valorId: 'otro_id', valorCodigo: 'win_fresh', valorEtiqueta: 'Win' };
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda({ excepciones: [minuscula] })])]), diseno(), new Set(), catalogo);

    expect(telas).toEqual([win]);
  });

  it('una tela que ya no está en el catálogo se conserva con su id del cierre', () => {
    const vieja = { atributoCodigo: 'TELA', valorId: 'tela_vieja', valorCodigo: 'VIEJA', valorEtiqueta: 'Vieja' };
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda({ excepciones: [vieja] })])]), diseno(), new Set(), catalogo);

    expect(telas).toEqual([{ id: 'tela_vieja', codigo: 'VIEJA', etiqueta: 'Vieja' }]);
  });

  it('una tela del pedido sin id que no está en el catálogo no se puede referenciar y se omite', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda()])], { codigo: 'DESCONOCIDA', etiqueta: 'Desconocida' }), diseno(), new Set(), catalogo);

    expect(telas).toEqual([]);
  });

  it('ordena las telas por etiqueta', () => {
    const telas = telasDeLaVersion(lista([grupo('CAMISETA', [prenda({ excepciones: [valor('TELA', win)] }), prenda({ excepciones: [valor('TELA', nova)] })])]), diseno(), new Set(), catalogo);

    expect(telas.map((tela) => tela.etiqueta)).toEqual(['Nova', 'Win Fresh']);
  });

  it('no depende de las prendas vivas: con la versión cerrada vacía no hay telas', () => {
    expect(telasDeLaVersion({}, {}, new Set(), catalogo)).toEqual([]);
  });
});

describe('disenosUsados', () => {
  it('lista cada diseño de la versión cerrada una sola vez', () => {
    const otro = prenda({ diseno: { id: 'dis_2', nombre: 'Secundario' } });

    expect(disenosUsados(lista([grupo('CAMISETA', [prenda(), prenda(), otro, prenda({ diseno: null })])]))).toEqual([
      { id: 'dis_1', nombre: 'Principal' },
      { id: 'dis_2', nombre: 'Secundario' },
    ]);
  });

  it('una versión sin prendas no usa ningún diseño', () => {
    expect(disenosUsados({})).toEqual([]);
  });
});

describe('cortesUsados', () => {
  const entallado = { codigo: 'ENTALLADO', etiqueta: 'Entallado' };
  const varon = { codigo: 'VARON', etiqueta: 'Varón' };

  it('cuenta las prendas de cada corte con el corte congelado en el cierre', () => {
    const prendas = [prenda({ corte: entallado, corteEsExcepcion: false }), prenda({ corte: entallado, corteEsExcepcion: false }), prenda({ corte: varon, corteEsExcepcion: true })];

    expect(cortesUsados(lista([grupo('CAMISETA', prendas, { corte: entallado })]))).toEqual([
      { codigo: 'ENTALLADO', etiqueta: 'Entallado', prendas: 2, excepciones: 0 },
      { codigo: 'VARON', etiqueta: 'Varón', prendas: 1, excepciones: 1 },
    ]);
  });

  it('en un cierre anterior deriva el corte de la excepción de la prenda o del grupo', () => {
    const conExcepcion = prenda({ excepciones: [{ atributoCodigo: 'CORTE', valorCodigo: 'VARON', valorEtiqueta: 'Varón' }] });

    const cortes = cortesUsados(lista([grupo('CAMISETA', [prenda(), conExcepcion], { corte: entallado })]));

    expect(cortes).toEqual([
      { codigo: 'ENTALLADO', etiqueta: 'Entallado', prendas: 1, excepciones: 0 },
      { codigo: 'VARON', etiqueta: 'Varón', prendas: 1, excepciones: 1 },
    ]);
  });

  it('las prendas sin corte registrado no aparecen', () => {
    expect(cortesUsados(lista([grupo('CAMISETA', [prenda()])]))).toEqual([]);
  });
});
