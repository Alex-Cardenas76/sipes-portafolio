interface Respuesta {
  estado: number;
  cuerpo: any;
}

export interface ContextoReglasPedido {
  prueba: (nombre: string, fn: () => Promise<void>) => Promise<void>;
  exito: (metodo: string, ruta: string, token: string | null, cuerpo?: unknown) => Promise<any>;
  rechazado: (metodo: string, ruta: string, token: string | null, cuerpo: unknown, estados: number[]) => Promise<Respuesta>;
  igual: (real: unknown, esperado: unknown, detalle?: string) => void;
  verdadero: (valor: unknown, detalle?: string) => void;
  token: string;
  pedidoId: string;
  valorTelaId: string;
}

export async function registrarPruebasReglasPedido(contexto: ContextoReglasPedido) {
  const { prueba, exito, rechazado, igual, verdadero, token, pedidoId, valorTelaId } = contexto;
  const ruta = `/api/pedidos/${pedidoId}`;

  await prueba('cerrar la Lista sin llegar a los mínimos responde 409 con el detalle de cada incumplimiento', async () => {
    const respuesta = await rechazado('POST', `${ruta}/bloques/LISTA/cerrar`, token, {}, [409]);
    igual(respuesta.cuerpo.message, 'La Lista no cumple los mínimos del pedido.');
    verdadero(Array.isArray(respuesta.cuerpo.incumplimientos) && respuesta.cuerpo.incumplimientos.length > 0, 'la respuesta trae la lista de incumplimientos');
    verdadero(respuesta.cuerpo.incumplimientos.every((texto: unknown) => typeof texto === 'string'));
  });

  await prueba('tela del pedido: se guarda, se valida y vuelve en la respuesta; el regalo ya no es un campo del pedido', async () => {
    const actualizado = await exito('PATCH', ruta, token, { telaValorId: valorTelaId });
    igual(actualizado.tela.id, valorTelaId);
    const leido = await exito('GET', ruta, token);
    igual(leido.tela.codigo, actualizado.tela.codigo);
    verdadero(!('pideRegalo' in leido) && !('banderolaRegaloLargoCm' in leido), 'el pedido no expone el regalo como paquete');

    await rechazado('PATCH', ruta, token, { telaValorId: 'no-existe' }, [400]);
    await rechazado('PATCH', ruta, token, { pideRegalo: true }, [400]);
    await rechazado('PATCH', ruta, token, { banderolaRegaloLargoCm: 300 }, [400]);

    const sinTela = await exito('PATCH', ruta, token, { telaValorId: null });
    igual(sinTela.tela, null);
  });

  await prueba('regalos individuales: lista vacía de inicio, tope de uno por cada 12 productos y banderola fija', async () => {
    const regalos = `${ruta}/regalos`;
    const inicial = await exito('GET', regalos, token);
    igual([inicial.totalAcordado, inicial.acordados, inicial.banderolaLargoCm, inicial.banderolaAnchoCm], [0, [], 180, 100]);
    igual((await exito('PUT', regalos, token, { regalos: [] })).totalAcordado, 0);
    await rechazado('PUT', regalos, token, { regalos: [{ tipo: 'LLAVERO', cantidad: 1 }] }, [400]);
    await rechazado('PUT', regalos, token, { regalos: [{ tipo: 'CAMISETA', cantidad: 0 }] }, [400]);
    await rechazado('PUT', regalos, token, { regalos: [{ tipo: 'CAMISETA', cantidad: 1 }, { tipo: 'CAMISETA', cantidad: 1 }] }, [400]);
    await rechazado('PUT', regalos, token, { regalos: [{ tipo: 'BANDEROLA', cantidad: inicial.maximo + 1 }] }, [400, 409]);
    await rechazado('PUT', regalos, token, { regalos: [{ tipo: 'BANDEROLA', cantidad: 1, largoCm: 300 }] }, [400]);
  });
}
