interface Respuesta {
  estado: number;
  cuerpo: any;
}

export interface ContextoEntregaNotificaciones {
  prueba: (nombre: string, fn: () => Promise<void>) => Promise<void>;
  exito: (metodo: string, ruta: string, token: string | null, cuerpo?: unknown) => Promise<any>;
  rechazado: (metodo: string, ruta: string, token: string | null, cuerpo: unknown, estados: number[]) => Promise<Respuesta>;
  igual: (real: unknown, esperado: unknown, detalle?: string) => void;
  verdadero: (valor: unknown, detalle?: string) => void;
  jwt: Record<string, string>;
  pedidoId: string;
}

export async function registrarPruebasTomarPreparacion(contexto: ContextoEntregaNotificaciones) {
  const { prueba, exito, rechazado, igual, verdadero, jwt, pedidoId } = contexto;

  await prueba('preparaciones disponibles: solo Diseño las ve y quien toma una se asigna como diseñador', async () => {
    await rechazado('GET', '/api/notificaciones/preparaciones-disponibles', jwt.rec, undefined, [403]);
    await rechazado('POST', `/api/notificaciones/preparaciones-disponibles/${pedidoId}/tomar`, jwt.rec, undefined, [403]);
    const disponibles: any[] = await exito('GET', '/api/notificaciones/preparaciones-disponibles', jwt.dis);
    verdadero(disponibles.some((pedido) => pedido.id === pedidoId), 'el pedido en EN_DISENO sin diseñador aparece como disponible');
    await rechazado('POST', '/api/notificaciones/preparaciones-disponibles/pedido-inexistente/tomar', jwt.dis, undefined, [404]);
    igual((await exito('POST', `/api/notificaciones/preparaciones-disponibles/${pedidoId}/tomar`, jwt.dis)).pedidoId, pedidoId);
    await rechazado('POST', `/api/notificaciones/preparaciones-disponibles/${pedidoId}/tomar`, jwt.dis, undefined, [409]);
    const despues: any[] = await exito('GET', '/api/notificaciones/preparaciones-disponibles', jwt.dis);
    verdadero(!despues.some((pedido) => pedido.id === pedidoId), 'el pedido tomado deja de estar disponible');
  });
}

export async function registrarPruebasEnvioAgencia(contexto: ContextoEntregaNotificaciones) {
  const { prueba, exito, rechazado, igual, verdadero, jwt, pedidoId } = contexto;
  const entrega = `/api/pedidos/${pedidoId}/entrega`;
  const envio = {
    modalidad: 'ENVIO_PROVINCIA', nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: '999888777', departamento: 'Arequipa', provincia: 'Arequipa',
    distrito: 'Yanahuara', agencia: 'Olva', referencia: 'Av. Ejército 100', codigoRecojo: '4455', motivoCambio: 'El cliente pide envío',
  };

  await prueba('pasar a envío después del cierre comercial, entregar la clave y confirmar la agencia', async () => {
    await exito('PUT', entrega, jwt.rec, envio);
    await rechazado('POST', `${entrega}/clave-entregada`, jwt.dis, undefined, [403]);
    const conClave = await exito('POST', `${entrega}/clave-entregada`, jwt.rec);
    verdadero(conClave.claveEntregadaEn, 'la clave queda con fecha de entrega');
    await rechazado('POST', `${entrega}/clave-entregada`, jwt.rec, undefined, [409]);

    await rechazado('POST', `${entrega}/agencia`, jwt.dis, { confirmadoAgencia: true, costoEnvio: 15, pagoEnvio: 'SUBLITEX' }, [403]);
    await rechazado('POST', `${entrega}/agencia`, jwt.des, { costoEnvio: 15, pagoEnvio: 'SUBLITEX' }, [400]);
    await rechazado('POST', `${entrega}/agencia`, jwt.des, { confirmadoAgencia: true, pagoEnvio: 'SUBLITEX' }, [400]);
    await rechazado('POST', `${entrega}/agencia`, jwt.des, { confirmadoAgencia: true, costoEnvio: 15 }, [400]);
    await rechazado('PATCH', `${entrega}/agencia`, jwt.des, { costoEnvio: 20 }, [409]);

    const registrada = await exito('POST', `${entrega}/agencia`, jwt.des, { confirmadoAgencia: true, costoEnvio: 15.5, pagoEnvio: 'SUBLITEX', numeroGuia: 'AG-100' });
    verdadero(registrada.entregadoAgenciaEn, 'queda la fecha de entrega a la agencia');
    igual([Number(registrada.costoEnvio), registrada.pagoEnvio, registrada.numeroGuia], [15.5, 'SUBLITEX', 'AG-100']);
    await rechazado('POST', `${entrega}/agencia`, jwt.des, { confirmadoAgencia: true, costoEnvio: 15, pagoEnvio: 'SUBLITEX' }, [409]);

    await rechazado('PATCH', `${entrega}/agencia`, jwt.dis, { costoEnvio: 20 }, [403]);
    await rechazado('PATCH', `${entrega}/agencia`, jwt.des, { costoEnvio: -1 }, [400]);
    const corregida = await exito('PATCH', `${entrega}/agencia`, jwt.des, { costoEnvio: 20, pagoEnvio: 'DESTINATARIO', numeroGuia: 'AG-101' });
    igual([Number(corregida.costoEnvio), corregida.pagoEnvio, corregida.numeroGuia], [20, 'DESTINATARIO', 'AG-101']);

    await rechazado('PUT', entrega, jwt.rec, { ...envio, modalidad: 'ENVIO_LOCAL' }, [409]);
    await rechazado('PUT', entrega, jwt.rec, { ...envio, agencia: 'Shalom' }, [409]);
  });
}
