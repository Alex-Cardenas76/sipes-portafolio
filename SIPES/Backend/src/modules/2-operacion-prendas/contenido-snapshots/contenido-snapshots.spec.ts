import { ConflictException } from '@nestjs/common';
import { ContenidoSnapshotsService } from './contenido-snapshots.service';

describe('ContenidoSnapshotsService', () => {
  const service = new ContenidoSnapshotsService();
  const pedido = { id: 'p1', codigo: 'SUB-001' };

  it('construye Lista con producto heredado, cantidad de prendas y orden por ID', async () => {
    const tx = {
      pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
      regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
      grupo: { findMany: jest.fn().mockResolvedValue([
        { id: 'g2', nombre: 'Alterna', tipoProducto: { id: 't2', codigo: 'KIT', nombre: 'Kit' }, cantidadContratada: 1, _count: { prendas: 0 }, justificacionDiferenciaCantidad: null, politicaNumeracion: 'LIBRE', participantes: [] },
        { id: 'g1', nombre: 'Principal', tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' }, cantidadContratada: 1, _count: { prendas: 1 }, justificacionDiferenciaCantidad: null, politicaNumeracion: 'UNICA', participantes: [
          { id: 'pa1', nombrePersona: 'Ana', prendas: [
            { id: 'pr1', tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' }, nombreEnPrenda: 'ANA', numero: '7', genero: 'NINA', tipoPrenda: 'VENTA', esArquero: false,
              talla: { id: 'ta1', codigo: '8', etiqueta: '8' }, tallaShort: null,
              diseno: { id: 'd1', nombre: 'Principal', tipoJugador: 'JUGADOR' }, excepciones: [], personalizaciones: [] },
          ] },
        ] },
      ]) },
    };
    const snapshot = await service.lista(tx as any, 'p1');
    expect(snapshot.datos.grupos.map((g) => g.id)).toEqual(['g1', 'g2']);
    expect(snapshot.datos.grupos[0].cantidadReal).toBe(1);
    expect(snapshot.datos.grupos[0].participantes[0].prendas[0].genero).toBe('NINA');
  });

  it('congela el producto de cada prenda sin duplicar la cantidad contratada', async () => {
    const camiseta = { id: 'p1', codigo: 'CAMISETA', nombre: 'Camiseta' };
    const conjunto = { id: 'p2', codigo: 'CONJUNTO', nombre: 'Conjunto' };
    const grupo = {
      id: 'g1', nombre: 'Equipo', tipoProducto: camiseta, productosPermitidosIds: ['p1', 'p2'],
      cantidadContratada: 2, _count: { prendas: 2 },
      participantes: [{ id: 'a1', prendas: [
        { id: 'r1', tipoProducto: camiseta, excepciones: [], personalizaciones: [] },
        { id: 'r2', tipoProducto: conjunto, excepciones: [], personalizaciones: [] },
      ] }],
    };
    const tx = {
      pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
      regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
      grupo: { findMany: jest.fn().mockResolvedValue([grupo]) },
    };
    const cierre = (await service.lista(tx as any, 'p1')).datos.grupos[0];
    expect(cierre).toMatchObject({ variosProductos: true, cantidadContratada: 2 });
    expect(cierre.participantes[0].prendas.map(({ producto }) => producto)).toEqual([camiseta, conjunto]);
  });

  it('congela el corte de cada grupo y lo deja en null si no lo hay', async () => {
    const tx = {
      pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
      regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
      grupo: { findMany: jest.fn().mockResolvedValue([
        { id: 'g1', nombre: 'Varones', tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' }, corteValor: { id: 'c1', codigo: 'VARON', etiqueta: 'Varón' }, cantidadContratada: 0, _count: { prendas: 0 }, justificacionDiferenciaCantidad: null, politicaNumeracion: 'LIBRE', participantes: [] },
        { id: 'g2', nombre: 'Mujeres', tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' }, cantidadContratada: 0, _count: { prendas: 0 }, justificacionDiferenciaCantidad: null, politicaNumeracion: 'LIBRE', participantes: [] },
      ]) },
    };
    const snapshot = await service.lista(tx as any, 'p1');
    expect(snapshot.datos.grupos[0].corte).toEqual({ id: 'c1', codigo: 'VARON', etiqueta: 'Varón' });
    expect(snapshot.datos.grupos[1].corte).toBeNull();
    expect(tx.grupo.findMany.mock.calls[0][0].include.corteValor).toBeDefined();
  });

  describe('corte efectivo de cada prenda en el cierre', () => {
    const corteGrupo = { id: 'c_entallado', codigo: 'ENTALLADO', etiqueta: 'Entallado' };
    const prendaBase = {
      tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' },
      nombreEnPrenda: 'ANA', numero: '7', genero: 'MUJER', tipoPrenda: 'VENTA', esArquero: false, observaciones: null,
      talla: { id: 'ta1', codigo: 'M', etiqueta: 'M' }, tallaShort: null, diseno: { id: 'd1', nombre: 'Principal', tipoJugador: 'JUGADOR' }, personalizaciones: [],
    };
    const excepcionCorte = { atributoId: 'a_corte', atributo: { codigo: 'CORTE', nombre: 'Corte' }, valorAtributoId: 'c_varon', valor: { codigo: 'VARON', etiqueta: 'Varón' }, motivo: null };

    function transaccion(prendas: object[]) {
      return {
        pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
        regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
        grupo: { findMany: jest.fn().mockResolvedValue([
          { id: 'g1', nombre: 'Grupo', tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' }, corteValor: corteGrupo, cantidadContratada: 2, _count: { prendas: 2 },
            justificacionDiferenciaCantidad: null, politicaNumeracion: 'LIBRE', participantes: [{ id: 'pa1', nombrePersona: 'Ana', prendas }] },
        ]) },
      } as any;
    }

    it('por defecto la prenda congela el corte de su grupo', async () => {
      const snapshot = await service.lista(transaccion([{ ...prendaBase, id: 'pr1', excepciones: [] }]), 'p1');

      const prenda = snapshot.datos.grupos[0].participantes[0].prendas[0];
      expect(prenda.corte).toEqual({ id: 'c_entallado', codigo: 'ENTALLADO', etiqueta: 'Entallado' });
      expect(prenda.corteEsExcepcion).toBe(false);
    });

    it('una excepción de corte reemplaza al del grupo y queda marcada', async () => {
      const snapshot = await service.lista(transaccion([{ ...prendaBase, id: 'pr1', excepciones: [excepcionCorte] }]), 'p1');

      const prenda = snapshot.datos.grupos[0].participantes[0].prendas[0];
      expect(prenda.corte).toEqual({ id: 'c_varon', codigo: 'VARON', etiqueta: 'Varón' });
      expect(prenda.corteEsExcepcion).toBe(true);
    });

    it('la excepción de otro atributo no cambia el corte', async () => {
      const tela = { atributoId: 'a_tela', atributo: { codigo: 'TELA', nombre: 'Tela' }, valorAtributoId: 'v_puma', valor: { codigo: 'PUMA', etiqueta: 'Puma' }, motivo: null };
      const snapshot = await service.lista(transaccion([{ ...prendaBase, id: 'pr1', excepciones: [tela] }]), 'p1');

      expect(snapshot.datos.grupos[0].participantes[0].prendas[0].corteEsExcepcion).toBe(false);
    });

    it('el corte del grupo y el de las prendas conviven en el mismo cierre', async () => {
      const snapshot = await service.lista(
        transaccion([{ ...prendaBase, id: 'pr1', excepciones: [] }, { ...prendaBase, id: 'pr2', excepciones: [excepcionCorte] }]),
        'p1',
      );

      expect(snapshot.datos.grupos[0].corte?.codigo).toBe('ENTALLADO');
      expect(snapshot.datos.grupos[0].participantes[0].prendas.map((p) => p.corte?.codigo)).toEqual(['ENTALLADO', 'VARON']);
    });
  });

  describe('grupo con corte Por prenda al cerrar Lista', () => {
    const recto = { id: 'c_recto', codigo: 'RECTO', etiqueta: 'Recto', activo: true };
    const princesa = { id: 'c_princesa', codigo: 'PRINCESA', etiqueta: 'Princesa', activo: true };
    const prendaBase = {
      tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' },
      nombreEnPrenda: 'ANA', numero: '7', genero: 'MUJER', tipoPrenda: 'VENTA', esArquero: false, observaciones: null, excepciones: [],
      talla: { id: 'ta1', codigo: 'M', etiqueta: 'M' }, tallaShort: null, diseno: { id: 'd1', nombre: 'Principal', tipoJugador: 'JUGADOR' }, personalizaciones: [],
    };

    function transaccion(prendas: object[]) {
      return {
        pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
        regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
        grupo: { findMany: jest.fn().mockResolvedValue([
          { id: 'g1', nombre: 'Equipo', tipoProducto: { id: 't1', codigo: 'CAMISETA', nombre: 'Camiseta' }, corteValorId: null, corteValor: null, cantidadContratada: 2, _count: { prendas: 2 },
            justificacionDiferenciaCantidad: null, politicaNumeracion: 'LIBRE', participantes: [{ id: 'pa1', nombrePersona: 'Ana', prendas }] },
        ]) },
      } as any;
    }

    it('congela el corte propio de cada prenda y marca el grupo como Por prenda', async () => {
      const snapshot = await service.lista(
        transaccion([{ ...prendaBase, id: 'pr1', corteValor: recto }, { ...prendaBase, id: 'pr2', corteValor: princesa }]),
        'p1',
      );

      const [grupo] = snapshot.datos.grupos;
      expect(grupo.corte).toBeNull();
      expect(grupo.cortePorPrenda).toBe(true);
      expect(grupo.participantes[0].prendas.map((prenda) => prenda.corte?.codigo)).toEqual(['RECTO', 'PRINCESA']);
      expect(grupo.participantes[0].prendas.every((prenda) => prenda.corteEsExcepcion === false)).toBe(true);
    });

    it('rechaza el cierre y nombra el grupo si una prenda no tiene corte', async () => {
      const cierre = service.lista(transaccion([{ ...prendaBase, id: 'pr1', corteValor: recto }, { ...prendaBase, id: 'pr2', corteValor: null }]), 'p1');

      await expect(cierre).rejects.toThrow(ConflictException);
      await expect(cierre).rejects.toThrow('«Equipo»');
    });

    it('rechaza el cierre si el corte de la prenda quedó inactivo', async () => {
      const cierre = service.lista(transaccion([{ ...prendaBase, id: 'pr1', corteValor: { ...recto, activo: false } }]), 'p1');

      await expect(cierre).rejects.toBeInstanceOf(ConflictException);
    });
  });

  it('congela los regalos acordados por tipo y cantidad, y no las medidas de la banderola', async () => {
    const regalos = [{ tipo: 'CAMISETA', cantidad: 2 }, { tipo: 'BANDEROLA', cantidad: 1 }];
    const tx = {
      pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
      regaloAcordado: { findMany: jest.fn().mockResolvedValue(regalos) },
      grupo: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const snapshot = await service.lista(tx as any, 'p1');

    expect(snapshot.datos.regalos).toEqual(regalos);
    expect(snapshot.datos).not.toHaveProperty('pideRegalo');
    expect(snapshot.datos).not.toHaveProperty('banderolaRegaloLargoCm');
    expect(tx.regaloAcordado.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { pedidoId: 'p1' } }));
  });

  it('sin regalos acordados el cierre guarda una lista vacía', async () => {
    const tx = { pedido: { findUnique: jest.fn().mockResolvedValue(pedido) }, regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) }, grupo: { findMany: jest.fn().mockResolvedValue([]) } };

    expect((await service.lista(tx as any, 'p1')).datos.regalos).toEqual([]);
  });

  it('toma la paleta histórica congelada, no los colores mutables del pedido', async () => {
    const tx = {
      pedido: { findUnique: jest.fn().mockResolvedValue(pedido) },
      diseno: { findMany: jest.fn().mockResolvedValue([
        { id: 'd1', nombre: 'Principal', tipoJugador: 'JUGADOR', productosPermitidos: [], configuracion: { valores: [] },
          versiones: [{ id: 'v1' }], versionAprobadaId: 'v1',
          versionAprobada: { id: 'v1', numero: 1, imagenUrl: 'mockup.png', aprobadoEn: new Date('2026-01-01T00:00:00Z'), canalAprobacion: 'WHATSAPP',
            colores: [{ colorPedidoId: 'c1', nombreCongelado: 'Azul original', codigoHexCongelado: '#003366', referenciaFisicaCongelada: null,
              cmykCCongelado: 100, cmykMCongelado: 80, cmykYCongelado: 30, cmykKCongelado: 20, rol: 'BASE', rolDetalle: null, orden: 1 }] } },
      ]) },
    };
    const snapshot = await service.diseno(tx as any, 'p1');
    expect(snapshot.datos.disenos[0].colores[0]).toEqual(expect.objectContaining({ nombre: 'Azul original', codigoHex: '#003366' }));
    expect(snapshot.datos.disenos[0].versionAprobada?.aprobadoEn).toBe('2026-01-01T00:00:00.000Z');
  });

  it('bloquea el cierre si la versión aprobada no es la última', async () => {
    const tx = {
      pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'p1' }) },
      diseno: { findMany: jest.fn().mockResolvedValue([
        { nombre: 'Principal', versiones: [{ id: 'v2' }], versionAprobadaId: 'v1' },
      ]) },
    };

    await expect(service.diseno(tx as any, 'p1')).rejects.toThrow('Aprueba la última versión');
  });
});
