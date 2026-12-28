import { cargarFaltantesDeBanderolas, faltantesDeBanderolas, resumirBanderolas } from './banderola-regalo';

const fila = (numero: number, referenciaUrl: string | null = 'storage://ref', contenido: string | null = null) => ({ numero, contenido, referenciaUrl });
const parte = (banderolaNumero: number | null, imagenPreviewUrl: string | null = 'storage://preview') => ({ id: `parte_${banderolaNumero}`, banderolaNumero, imagenPreviewUrl });

describe('resumirBanderolas', () => {
  it('sin banderolas acordadas no hay sección', () => {
    expect(resumirBanderolas(0, [], [])).toEqual([]);
  });

  it('una banderola sin referencia está en espera de la referencia', () => {
    expect(resumirBanderolas(1, [], [])).toEqual([
      { numero: 1, contenido: null, tieneReferencia: false, parteId: null, parteTienePreview: false, estado: 'EN_ESPERA_DE_REFERENCIA' },
    ]);
  });

  it('con la referencia subida Diseño ya puede prepararla', () => {
    const [banderola] = resumirBanderolas(1, [fila(1, 'storage://ref', 'Escudo y lema')], []);

    expect(banderola).toMatchObject({ tieneReferencia: true, contenido: 'Escudo y lema', estado: 'REFERENCIA_LISTA' });
  });

  it('cada banderola se trata individualmente con su propia referencia y parte', () => {
    const resumen = resumirBanderolas(3, [fila(1), fila(3, null, 'Solo texto')], [parte(1)]);

    expect(resumen.map((banderola) => [banderola.numero, banderola.estado])).toEqual([
      [1, 'PARTE_REGISTRADA'],
      [2, 'EN_ESPERA_DE_REFERENCIA'],
      [3, 'EN_ESPERA_DE_REFERENCIA'],
    ]);
  });

  it('ignora las filas de banderolas que ya no están acordadas', () => {
    expect(resumirBanderolas(1, [fila(1), fila(2)], [])).toHaveLength(1);
  });
});

describe('faltantesDeBanderolas', () => {
  it('no falta nada cuando cada banderola tiene su referencia y su parte con vista previa', () => {
    const partes = [parte(1), parte(2)];

    expect(faltantesDeBanderolas(resumirBanderolas(2, [fila(1), fila(2)], partes), partes)).toEqual([]);
  });

  it('indica qué falta de cada banderola', () => {
    const partes = [parte(2, null)];
    const faltantes = faltantesDeBanderolas(resumirBanderolas(3, [fila(1), fila(2)], partes), partes);

    expect(faltantes).toEqual([
      'Falta la parte de preparación de la banderola 1.',
      'Falta la vista previa de la parte de la banderola 2.',
      'Falta la referencia del cliente de la banderola 3.',
      'Falta la parte de preparación de la banderola 3.',
    ]);
  });

  it('una parte de una banderola que ya no está acordada se debe eliminar', () => {
    const partes = [parte(1), parte(2)];

    expect(faltantesDeBanderolas(resumirBanderolas(1, [fila(1)], partes), partes)).toEqual([
      'La parte de la banderola 2 corresponde a una banderola que ya no está acordada; elimínela.',
    ]);
  });
});

describe('cargarFaltantesDeBanderolas', () => {
  const db = (cantidad: number | null, filas: ReturnType<typeof fila>[] = []) => ({
    regaloAcordado: { findFirst: jest.fn().mockResolvedValue(cantidad === null ? null : { cantidad }) },
    banderolaRegalo: { findMany: jest.fn().mockResolvedValue(filas) },
  });

  it('si el pedido no incluye banderola no aplica sus validaciones ni consulta las referencias', async () => {
    const lector = db(null);

    expect(await cargarFaltantesDeBanderolas(lector, 'ped_1', [])).toEqual([]);
    expect(lector.banderolaRegalo.findMany).not.toHaveBeenCalled();
  });

  it('con banderolas acordadas informa lo que falta', async () => {
    expect(await cargarFaltantesDeBanderolas(db(1), 'ped_1', [])).toEqual([
      'Falta la referencia del cliente de la banderola 1.',
      'Falta la parte de preparación de la banderola 1.',
    ]);
  });
});
