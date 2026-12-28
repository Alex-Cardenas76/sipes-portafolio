import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { PrendasService } from './prendas.service';

const prenda = (id: string, tipoPrenda: string) => ({
  id,
  tipoPrenda,
  nombreEnPrenda: 'ANA',
  numero: '7',
  tallaId: 'ta_1',
  disenoId: 'dis_1',
});

function crearServicio(contratada: number, ventas: number, regalos: number, justificacion: string | null = null) {
  const prendas = [
    ...Array.from({ length: ventas }, (_, i) => prenda(`v${i}`, 'VENTA')),
    ...Array.from({ length: regalos }, (_, i) => prenda(`r${i}`, 'OBSEQUIO')),
  ];
  const grupo = {
    id: 'gru_1',
    cantidadContratada: contratada,
    justificacionDiferenciaCantidad: justificacion,
    corteValor: { activo: true },
    participantes: [{ id: 'par_1', prendas }],
    prendas,
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1', codigo: 'SUB-000001', grupos: [grupo] }) },
    prenda: { findMany: jest.fn().mockResolvedValue([]) },
    regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return new PrendasService(prisma, new AuditoriaService(prisma));
}

const codigos = async (servicio: PrendasService) => (await servicio.diagnosticoCierreLista('ped_1')).alertasBloqueantes.map((alerta) => alerta.codigo);

describe('PrendasService.diagnosticoCierreLista: la cantidad contratada solo cuenta las ventas', () => {
  it('13 contratadas con 13 de venta y 1 de regalo cumplen: el regalo no cuenta', async () => {
    const servicio = crearServicio(13, 13, 1);

    expect(await codigos(servicio)).toEqual([]);
    expect((await servicio.diagnosticoCierreLista('ped_1')).aptoParaCierre).toBe(true);
  });

  it('13 contratadas con 12 de venta y 1 de regalo no cumplen aunque sumen 13 prendas', async () => {
    expect(await codigos(crearServicio(13, 12, 1))).toEqual(['CANTIDAD_SIN_JUSTIFICAR']);
  });

  it('14 contratadas con 13 de venta y 1 de regalo tampoco cumplen: el regalo no completa lo contratado', async () => {
    expect(await codigos(crearServicio(14, 13, 1))).toEqual(['CANTIDAD_SIN_JUSTIFICAR']);
  });

  it('una diferencia justificada por Recepción no bloquea el cierre', async () => {
    expect(await codigos(crearServicio(14, 13, 1, 'El cliente quitó una prenda'))).toEqual([]);
  });
});
