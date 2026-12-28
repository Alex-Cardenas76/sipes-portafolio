const ENLACE_CDR = 'https://drive.google.com/file/d/proyecto-cdr/view';
const ENLACE_ZIP = 'https://drive.google.com/file/d/tiff-alta-calidad/view';

interface Respuesta {
  estado: number;
  cuerpo: any;
}

export interface ContextoPreparacionPartes {
  prueba: (nombre: string, fn: () => Promise<void>) => Promise<void>;
  exito: (metodo: string, ruta: string, token: string | null, cuerpo?: unknown) => Promise<any>;
  rechazado: (metodo: string, ruta: string, token: string | null, cuerpo: unknown, estados: number[]) => Promise<Respuesta>;
  igual: (real: unknown, esperado: unknown, detalle?: string) => void;
  verdadero: (valor: unknown, detalle?: string) => void;
  archivo: (campo: string, nombre: string, tipo: string, contenido: Buffer) => FormData;
  png: Buffer;
  jwt: Record<string, string>;
  pedidoId: string;
  preparacionId: string;
  telaDryId: string;
  telaMicroId: string;
}

export interface PartesRegistradas {
  dryA: any;
  dryB: any;
  micro: any;
  rib: any;
}

function formularioParte(contexto: ContextoPreparacionPartes, datos: Record<string, string>, conPreview = true) {
  const formulario = conPreview ? contexto.archivo('preview', 'parte.png', 'image/png', contexto.png) : new FormData();
  for (const [campo, valor] of Object.entries(datos)) formulario.append(campo, valor);
  return formulario;
}

export async function registrarPruebasPreparacionPartes(contexto: ContextoPreparacionPartes): Promise<PartesRegistradas> {
  const { prueba, exito, rechazado, igual, verdadero, jwt, preparacionId, telaDryId, telaMicroId } = contexto;
  const ruta = `/api/preparaciones/${preparacionId}`;
  const partes: Partial<PartesRegistradas> = {};
  let preparacion: any;

  await prueba('partes TIF: solo Diseño, la tela debe ser del pedido y RIB no lleva tela', async () => {
    await rechazado('POST', `${ruta}/partes`, jwt.rec, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '178', largoCm: '548' }), [403]);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: 'tela-inexistente', anchoCm: '178', largoCm: '548' }), [400]);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'RIB', telaValorId: telaDryId, anchoCm: '125', largoCm: '391' }), [400]);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'OTRA', anchoCm: '125', largoCm: '391' }), [400]);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '0', largoCm: '548' }), [400]);

    preparacion = await exito('GET', ruta, jwt.dis);
    const idsTelas = preparacion.telasPedido.map((tela: any) => tela.id);
    verdadero(idsTelas.includes(telaDryId) && idsTelas.includes(telaMicroId), 'las telas del pedido incluyen la del diseño y la de la excepción');
  });

  await prueba('partes TIF: agregar, corregir y quitar solo la última', async () => {
    preparacion = await exito('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '178', largoCm: '548' }));
    partes.dryA = preparacion.partes[0];
    igual([partes.dryA.numero, partes.dryA.tipo, partes.dryA.telaValorId, partes.dryA.tienePreview], [1, 'TELA', telaDryId, true]);

    preparacion = await exito('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '120', largoCm: '300' }));
    partes.dryB = preparacion.partes[1];
    preparacion = await exito('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaMicroId, anchoCm: '150', largoCm: '400' }));
    partes.micro = preparacion.partes[2];
    preparacion = await exito('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'RIB', anchoCm: '125', largoCm: '391' }));
    partes.rib = preparacion.partes[3];
    igual([partes.rib.tipo, partes.rib.telaValorId], ['RIB', null]);
    igual(preparacion.resumenPartes.totalPartes, 4);
    igual(preparacion.resumenPartes.partesRib, 1);

    await rechazado('DELETE', `${ruta}/partes/${partes.dryA.id}`, jwt.dis, undefined, [409]);
    const sinRib = await exito('DELETE', `${ruta}/partes/${partes.rib.id}`, jwt.dis);
    igual(sinRib.partes.length, 3);
    preparacion = await exito('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'RIB', anchoCm: '125', largoCm: '391' }));
    partes.rib = preparacion.partes[3];

    const corregida = await exito('PUT', `${ruta}/partes/${partes.dryB.id}`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '120', largoCm: '300' }, false));
    igual(corregida.partes.find((parte: any) => parte.id === partes.dryB.id).tienePreview, true);
    verdadero((await exito('GET', `${ruta}/partes/${partes.dryA.id}/preview`, jwt.ope)).url);
    await rechazado('POST', `${ruta}/partes/${partes.dryA.id}/verificar`, jwt.ope, undefined, [403]);
    await rechazado('POST', `${ruta}/partes/inexistente/verificar`, jwt.dis, undefined, [404]);
    const verificada = await exito('POST', `${ruta}/partes/${partes.dryA.id}/verificar`, jwt.dis);
    igual(verificada.partes.find((parte: any) => parte.id === partes.dryA.id).pendienteVerificacion, false);
  });

  await prueba('referencia: lista nominal de la versión aceptada, legible por todos los roles que leen la preparación', async () => {
    const lectura = await exito('GET', `${ruta}/referencia`, jwt.dis);
    igual(lectura.preparacionId, preparacionId);
    igual(lectura.fuente, 'ACEPTADA');
    verdadero(lectura.filas.length > 0, 'trae una fila por prenda de la versión cerrada');
    verdadero(lectura.filas.every((fila: any) => fila.tallaEtiqueta && fila.corte && ['VENTA', 'OBSEQUIO', 'MUESTRA'].includes(fila.tipoPrenda)), 'cada fila trae talla, corte y tipo de prenda');
    verdadero(lectura.filas.every((fila: any) => typeof fila.esArquero === 'boolean' && typeof fila.corteEsExcepcion === 'boolean'));
    const vigente = await exito('GET', ruta, jwt.dis);
    igual([lectura.cierreLista.id, lectura.cierreDiseno.id], [vigente.cierreLista.id, vigente.cierreDiseno.id]);
    for (const token of [jwt.rec, jwt.adm, jwt.ope, jwt.des]) igual((await exito('GET', `${ruta}/referencia`, token)).filas.length, lectura.filas.length);
    await rechazado('GET', `${ruta}/referencia`, null, undefined, [401]);
    await rechazado('GET', '/api/preparaciones/inexistente/referencia', jwt.dis, undefined, [404]);
  });

  const banderolas = `/api/pedidos/${contexto.pedidoId}/banderolas`;
  const referencia = (contenido?: string) => {
    const formulario = contexto.archivo('referencia', 'referencia.png', 'image/png', contexto.png);
    if (contenido) formulario.append('contenido', contenido);
    return formulario;
  };

  await prueba('banderolas: sin banderola acordada no hay sección; acordada queda en espera de la referencia de Recepción', async () => {
    igual((await exito('GET', banderolas, jwt.dis)).cantidad, 0);
    igual(preparacion.banderolas, []);
    await exito('PUT', `/api/pedidos/${contexto.pedidoId}/regalos`, jwt.rec, { regalos: [{ tipo: 'BANDEROLA', cantidad: 1 }] });
    const pendiente = await exito('GET', banderolas, jwt.dis);
    igual([pendiente.cantidad, pendiente.anchoCm, pendiente.altoCm], [1, 180, 100]);
    igual(pendiente.banderolas[0].estado, 'EN_ESPERA_DE_REFERENCIA');
    await rechazado('GET', banderolas, jwt.ope, undefined, [403]);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'BANDEROLA', banderolaNumero: '1' }), [409]);
    preparacion = await exito('GET', ruta, jwt.dis);
    igual(preparacion.banderolas[0].estado, 'EN_ESPERA_DE_REFERENCIA');
    await rechazado('POST', `${ruta}/enviar-revision`, jwt.dis, undefined, [400]);
  });

  await prueba('banderolas: Recepción sube la referencia, Diseño la consulta y prepara la parte fija de 180 x 100', async () => {
    const primera = `${banderolas}/1`;
    await rechazado('PUT', primera, jwt.dis, referencia('x'), [403]);
    await rechazado('PUT', primera, jwt.rec, new FormData(), [400]);
    await rechazado('PUT', `${banderolas}/2`, jwt.rec, referencia(), [409]);
    await rechazado('PUT', `${banderolas}/0`, jwt.rec, referencia(), [400]);
    await rechazado('GET', `${primera}/referencia`, jwt.dis, undefined, [404]);
    const lista = await exito('PUT', primera, jwt.rec, referencia('Escudo y lema'));
    igual([lista.banderolas[0].estado, lista.banderolas[0].contenido, lista.banderolas[0].tieneReferencia], ['REFERENCIA_LISTA', 'Escudo y lema', true]);
    verdadero((await exito('GET', `${primera}/referencia`, jwt.dis)).url);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'BANDEROLA', banderolaNumero: '9' }), [409]);
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'BANDEROLA' }), [400]);
    preparacion = await exito('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'BANDEROLA', banderolaNumero: '1', anchoCm: '300', largoCm: '300' }));
    const parte = preparacion.partes.find((candidata: any) => candidata.tipo === 'BANDEROLA');
    igual([parte.banderolaNumero, parte.anchoCm, parte.largoCm, parte.telaValorId, parte.tienePreview], [1, 180, 100, null, true]);
    igual(preparacion.banderolas[0].estado, 'PARTE_REGISTRADA');
    await rechazado('POST', `${ruta}/partes`, jwt.dis, formularioParte(contexto, { tipo: 'BANDEROLA', banderolaNumero: '1' }), [409]);
  });

  await prueba('el ciclo BORRADOR, PARA_REVISION, OBSERVADA y de nuevo PARA_REVISION con partes', async () => {
    await rechazado('POST', `${ruta}/aprobar`, jwt.rec, {}, [409]);
    await rechazado('POST', `${ruta}/enviar-revision`, jwt.dis, undefined, [400]);
    await rechazado('PUT', `${ruta}/enlaces`, jwt.dis, { enlaceCorel: 'http://drive.google.com/archivo.cdr' }, [400]);
    await rechazado('PUT', `${ruta}/enlaces`, jwt.rec, { enlaceCorel: ENLACE_CDR }, [403]);
    preparacion = await exito('PUT', `${ruta}/enlaces`, jwt.dis, { enlaceCorel: ENLACE_CDR });
    igual([preparacion.enlaceCorel, preparacion.enlaceZipTiff], [ENLACE_CDR, null]);
    preparacion = await exito('POST', `${ruta}/enviar-revision`, jwt.dis);
    igual(preparacion.estado, 'PARA_REVISION');
    await rechazado('PUT', `${ruta}/enlaces`, jwt.dis, { enlaceZipTiff: ENLACE_ZIP }, [409]);
    const avisoRec: any[] = await exito('GET', '/api/notificaciones?noLeidas=true', jwt.rec);
    verdadero(avisoRec.some((n) => n.tipo === 'PREPARACION_PARA_REVISION' && n.entidadId === preparacion.id), 'Recepción debe ser avisada');
    await rechazado('PUT', `${ruta}/partes/${partes.dryB.id}`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '1', largoCm: '1' }, false), [409]);
    await rechazado('PUT', `${banderolas}/1`, jwt.rec, referencia(), [409]);
    await rechazado('POST', `${ruta}/observar`, jwt.rec, {}, [400]);
    await rechazado('POST', `${ruta}/observar`, jwt.dis, { comentario: 'x' }, [403]);
    preparacion = await exito('POST', `${ruta}/observar`, jwt.rec, { comentario: 'Falta margen en las mangas' });
    igual(preparacion.estado, 'OBSERVADA');
    igual(preparacion.comentarioRevision, 'Falta margen en las mangas');
    preparacion = await exito('PUT', `${ruta}/enlaces`, jwt.dis, { enlaceZipTiff: ENLACE_ZIP });
    igual([preparacion.enlaceCorel, preparacion.enlaceZipTiff], [ENLACE_CDR, ENLACE_ZIP]);
    const avisoDis: any[] = await exito('GET', '/api/notificaciones?noLeidas=true', jwt.dis);
    const observada = avisoDis.find((n) => n.tipo === 'PREPARACION_OBSERVADA' && n.mensaje.includes('mangas'));
    verdadero(observada, 'Diseño debe ser avisado');
    verdadero((await exito('PATCH', `/api/notificaciones/${observada.id}/leida`, jwt.dis)).leidaEn);
    await rechazado('PATCH', `/api/notificaciones/${observada.id}/leida`, jwt.ope, undefined, [404]);
    const restantes: any[] = await exito('GET', '/api/notificaciones?noLeidas=true', jwt.dis);
    igual(restantes.length, avisoDis.length - 1);
    igual((await exito('PATCH', '/api/notificaciones/leidas', jwt.dis)).marcadas, restantes.length);
    const corregida = await exito('PUT', `${ruta}/partes/${partes.dryB.id}`, jwt.dis, formularioParte(contexto, { tipo: 'TELA', telaValorId: telaDryId, anchoCm: '125', largoCm: '305' }, false));
    igual(corregida.partes.find((parte: any) => parte.id === partes.dryB.id).anchoCm, 125);
    // Recepción corrige la referencia de la banderola mientras la preparación está observada: Diseño debe revisar su trabajo.
    await exito('PUT', `${banderolas}/1`, jwt.rec, referencia());
    const conReferenciaNueva = await exito('GET', ruta, jwt.dis);
    igual(conReferenciaNueva.partes.find((parte: any) => parte.tipo === 'BANDEROLA').pendienteVerificacion, true);
    await rechazado('POST', `${ruta}/enviar-revision`, jwt.dis, undefined, [400]);
    preparacion = await exito('POST', `${ruta}/enviar-revision`, jwt.dis, { confirmaRevisionPartes: true });
    igual(preparacion.estado, 'PARA_REVISION');
    igual(preparacion.partesPendientesVerificacion, 0);
  });

  await prueba('aprobar la preparación: solo Recepción y una sola aprobada por pedido', async () => {
    await rechazado('POST', `${ruta}/aprobar`, jwt.dis, {}, [403]);
    preparacion = await exito('POST', `${ruta}/aprobar`, jwt.rec, { comentario: 'Conforme' });
    igual(preparacion.estado, 'APROBADA');
    const lista = await exito('GET', `/api/pedidos/${contexto.pedidoId}/preparaciones`, jwt.ope);
    igual(lista.length, 1);
    await rechazado('POST', `${ruta}/enviar-revision`, jwt.dis, undefined, [409]);
    await rechazado('PUT', `${ruta}/enlaces`, jwt.dis, { enlaceZipTiff: null }, [409]);
    await rechazado('PUT', `${banderolas}/1`, jwt.rec, referencia(), [409]);
    await rechazado('PUT', `/api/pedidos/${contexto.pedidoId}/regalos`, jwt.rec, { regalos: [{ tipo: 'BANDEROLA', cantidad: 2 }] }, [409]);
  });

  return partes as PartesRegistradas;
}

export interface ContextoNestingPartes {
  prueba: ContextoPreparacionPartes['prueba'];
  exito: ContextoPreparacionPartes['exito'];
  rechazado: ContextoPreparacionPartes['rechazado'];
  igual: ContextoPreparacionPartes['igual'];
  verdadero: ContextoPreparacionPartes['verdadero'];
  jwt: Record<string, string>;
  pedidoId: string;
  pedidoAjenoId: string;
  nesting: any;
  nestingOtraTela: any;
  partes: PartesRegistradas;
}

export async function registrarPruebasNestingPartes(contexto: ContextoNestingPartes) {
  const { prueba, exito, rechazado, igual, jwt, pedidoId, pedidoAjenoId, nesting, nestingOtraTela, partes } = contexto;
  const ruta = `/api/nestings/${nesting.id}/partes`;

  await prueba('partes TIF aprobadas en el nesting: misma tela, mismo pedido, medidas aprobadas y consumo por pedido', async () => {
    await rechazado('POST', ruta, jwt.rec, { pedidoId, preparacionParteId: partes.dryA.id }, [403]);
    await rechazado('POST', ruta, jwt.dis, { pedidoId }, [400]);
    await rechazado('POST', ruta, jwt.dis, { pedidoId, preparacionParteId: partes.dryA.id, preparacionProduccionDetalleId: 'detalle', anchoCm: 60, largoCm: 70 }, [400]);
    await rechazado('POST', ruta, jwt.dis, { pedidoId, preparacionParteId: partes.rib.id }, [400]);
    await rechazado('POST', ruta, jwt.dis, { pedidoId, preparacionParteId: 'parte-inexistente' }, [400]);
    await rechazado('POST', ruta, jwt.dis, { pedidoId: pedidoAjenoId, preparacionParteId: partes.dryA.id }, [400]);
    await rechazado('POST', `/api/nestings/${nestingOtraTela.id}/partes`, jwt.dis, { pedidoId, preparacionParteId: partes.dryA.id }, [400]);

    await exito('POST', ruta, jwt.dis, { pedidoId, preparacionParteId: partes.dryA.id });
    const completo = await exito('POST', ruta, jwt.ope, { pedidoId, preparacionParteId: partes.dryB.id });
    igual(completo.partes.map((p: any) => p.numeroParte), [1, 2]);
    igual(completo.areaPartesCm2, 178 * 548 + 125 * 305);
    igual(completo.consumoPorPedido.length, 1);
    igual([completo.consumoPorPedido[0].partes, completo.consumoPorPedido[0].largoProporcionalCm], [2, 1000]);
    await rechazado('POST', ruta, jwt.dis, { pedidoId, preparacionParteId: partes.dryA.id }, [400, 409]);
    await rechazado('PATCH', `/api/nestings/${nesting.id}`, jwt.rec, { largoTotalCm: 900 }, [403]);
    igual((await exito('PATCH', `/api/nestings/${nesting.id}`, jwt.dis, { largoTotalCm: 900 })).largoTotalCm, 900);
    const sinUna = await exito('DELETE', `${ruta}/${completo.partes[1].id}`, jwt.dis);
    igual(sinUna.partes.length, 1);
    igual((await exito('GET', `/api/nestings?pedidoId=${pedidoId}`, jwt.rec)).length, 1);
  });
}
