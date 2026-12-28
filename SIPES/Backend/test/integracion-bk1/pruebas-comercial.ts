import { Flujo, PDF, PNG, archivo, exito, http, igual, prueba, rechazado, rechazado_sql, verdadero } from './infraestructura-flujo';

export async function registrarPruebasComercial(f: Flujo) {
  const { dueno, jwt, usuarios, campoDe, firmador } = f;
  const { pedido } = f.datos;

  console.log('--- BK3: Comercial');
  const dinero = (valor: unknown) => Number(valor);
  const rutaConfirmaciones = `/api/pedidos/${pedido.id}/confirmaciones`;
  const rutaProformas = `/api/pedidos/${pedido.id}/proformas`;
  const rutaCostos = `/api/pedidos/${pedido.id}/costos`;
  const pdf = () => archivo('pdf', 'documento.pdf', 'application/pdf', PDF);
  const aceptacion = () => ({ nombre: 'Juan Pérez', dni: '12345678', canalAceptacion: 'WHATSAPP', fechaAceptacion: new Date().toISOString() });
  const captura = () => {
    const formulario = archivo('archivo', 'firma.png', 'image/png', PNG);
    for (const [campo, valor] of Object.entries(aceptacion())) formulario.append(campo, valor);
    return formulario;
  };
  let confirmacion1: any, confirmacion2: any, confirmacion3: any, proforma: any;
  const estadoPedido = async () => (await exito('GET', `/api/pedidos/${pedido.id}`, jwt.rec)).estado;
  const comercial = () => exito('GET', `/api/pedidos/${pedido.id}/comercial`, jwt.rec);
  const irAEnDiseno = (estados: number[]) => rechazado('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_DISENO' }, estados);

  /**
   * Deja confirmados unos costos cuyo total es exactamente el objetivo: calcula si hace falta, resuelve los ajustes
   * pendientes de revisión y cubre la diferencia con un ajuste de Recepción.
   */
  const confirmarCostosPorTotal = async (objetivo: number) => {
    const respuesta = await http('GET', `${rutaCostos}/vigente`, jwt.rec);
    let costos = respuesta.estado === 200 ? respuesta.cuerpo : await exito('POST', `${rutaCostos}/calcular`, jwt.rec, {});
    igual(costos.estado, 'BORRADOR');
    for (const item of costos.items.filter((i: any) => i.pendienteRevision)) {
      await exito('POST', `/api/costos/${costos.id}/items/${item.id}/mantener`, jwt.rec);
    }
    costos = await exito('GET', `/api/costos/${costos.id}`, jwt.rec);
    const diferencia = Math.round((objetivo - dinero(costos.subtotal)) * 100) / 100;
    if (diferencia !== 0) {
      const tipo = diferencia > 0 ? 'ADICIONAL' : 'DESCUENTO';
      await exito('POST', `/api/costos/${costos.id}/items`, jwt.rec, { tipo, descripcion: 'Ajuste de la prueba', cantidad: 1, precioUnitario: Math.abs(diferencia), motivo: 'Acordado con el cliente' });
    }
    const confirmados = await exito('POST', `/api/costos/${costos.id}/confirmar`, jwt.rec, { advertenciasRevisadas: true });
    igual([confirmados.estado, dinero(confirmados.subtotal)], ['CONFIRMADO', objetivo]);
    return confirmados;
  };

  await prueba('usuario DESPACHO, tarifas vigentes y pedido en EN_REVISION', async () => {
    usuarios.des = await exito('POST', '/api/auth/register', jwt.adm, { email: 'des@sublitex.com', password: 'Clave12345', nombre: 'des', rol: 'DESPACHO' });
    jwt.des = firmador.sign({ sub: usuarios.des.id, email: usuarios.des.email, rol: 'DESPACHO' });
    await exito('POST', '/api/catalogos/tarifas', jwt.adm, { tipo: 'PRODUCTO', concepto: 'CAMISETA', valor: 50 });
    await exito('POST', '/api/catalogos/tarifas', jwt.adm, { tipo: 'TALLA', concepto: 'L', valor: 3 });
    await exito('POST', '/api/catalogos/tarifas', jwt.adm, { tipo: 'TELA', concepto: 'MICRO', valor: 5, base: 'CAMISETA' });
    igual(await estadoPedido(), 'EN_RECOLECCION');
    await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_REVISION' });
  });
  await prueba('costos: solo Comercial los opera, se calculan desde los cierres y la confirmación no se crea sin ellos', async () => {
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.dis, {}, [403]);
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.ope, {}, [403]);
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.des, {}, [403]);
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.rec, { porcentajeAdelanto: 150 }, [400]);
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.rec, { porcentajeAdelanto: 49 }, [400]);
    await rechazado('POST', '/api/pedidos/inexistente/costos/calcular', jwt.rec, {}, [404]);
    await rechazado('POST', rutaConfirmaciones, jwt.rec, {}, [409]);
    await rechazado('POST', rutaProformas, jwt.rec, {}, [409]);

    const calculados = await exito('POST', `${rutaCostos}/calcular`, jwt.rec, {});
    igual([calculados.estado, calculados.version, calculados.creadoPorNombre], ['BORRADOR', 1, usuarios.rec.nombre]);
    verdadero(calculados.items.length > 0 && calculados.items.every((i: any) => i.origen === 'SISTEMA' && i.precioCalculado !== null));
    verdadero(calculados.items.every((i: any) => dinero(i.precioUnitario) === dinero(i.precioCalculado)), 'sin ajustes el precio acordado es el calculado');
    igual(dinero(calculados.porcentajeAdelanto), 50);
    igual(dinero(calculados.montoAdelantoRequerido), dinero(calculados.subtotal) / 2);
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.rec, {}, [409]);
    igual((await exito('GET', `${rutaCostos}/vigente`, jwt.rec)).id, calculados.id);
    verdadero((await exito('GET', rutaCostos, jwt.rec)).some((c: any) => c.id === calculados.id));
    igual((await exito('GET', `/api/costos/${calculados.id}`, jwt.rec)).id, calculados.id);
    await rechazado('GET', `${rutaCostos}/vigente`, jwt.des, undefined, [403]);
  });
  await prueba('ajustes: un concepto del sistema no se quita, un ajuste de Recepción exige motivo y el adelanto cumple el mínimo', async () => {
    const costos = await exito('GET', `${rutaCostos}/vigente`, jwt.rec);
    const delSistema = costos.items.find((i: any) => i.origen === 'SISTEMA');
    await rechazado('POST', `/api/costos/${costos.id}/items/${delSistema.id}/quitar`, jwt.rec, { motivo: 'No corresponde' }, [400, 409]);
    await rechazado('POST', `/api/costos/${costos.id}/items`, jwt.rec, { tipo: 'ADICIONAL', descripcion: 'Bordado', cantidad: 1, precioUnitario: 20 }, [400]);
    await rechazado('POST', `/api/costos/${costos.id}/items`, jwt.rec, { tipo: 'PRODUCTO', descripcion: 'Camiseta', cantidad: 1, precioUnitario: 20, motivo: 'x' }, [400]);
    await rechazado('POST', `/api/costos/${costos.id}/items`, jwt.des, { tipo: 'ADICIONAL', descripcion: 'Bordado', cantidad: 1, precioUnitario: 20, motivo: 'Pedido del cliente' }, [403]);
    const adicional = await exito('POST', `/api/costos/${costos.id}/items`, jwt.rec, { tipo: 'ADICIONAL', descripcion: 'Bordado de escudo', cantidad: 1, precioUnitario: 20.5, motivo: 'Pedido del cliente' });
    const item = adicional.items.find((i: any) => i.descripcion === 'Bordado de escudo');
    igual([item.origen, item.precioCalculado, item.motivo, item.modificadoPorNombre], ['AJUSTE', null, 'Pedido del cliente', usuarios.rec.nombre]);
    igual(dinero(adicional.subtotal), dinero(costos.subtotal) + 20.5);
    const descuento = await exito('POST', `/api/costos/${costos.id}/items`, jwt.rec, { tipo: 'DESCUENTO', descripcion: 'Descuento autorizado', cantidad: 1, precioUnitario: 10, motivo: 'Autorizado por gerencia' });
    igual(dinero(descuento.subtotal), dinero(costos.subtotal) + 10.5);
    igual(dinero(descuento.items.find((i: any) => i.tipo === 'DESCUENTO').subtotal), -10);
    const sinDescuento = await exito('POST', `/api/costos/${costos.id}/items/${descuento.items.find((i: any) => i.tipo === 'DESCUENTO').id}/quitar`, jwt.rec, { motivo: 'Ya no aplica' });
    igual(dinero(sinDescuento.subtotal), dinero(costos.subtotal) + 20.5);
    const acordado = await exito('PATCH', `/api/costos/${costos.id}/items/${delSistema.id}`, jwt.rec, { precioUnitario: dinero(delSistema.precioCalculado) + 1, motivo: 'Precio acordado por volumen' });
    const modificado = acordado.items.find((i: any) => i.id === delSistema.id);
    igual([dinero(modificado.precioUnitario), dinero(modificado.precioCalculado)], [dinero(delSistema.precioCalculado) + 1, dinero(delSistema.precioCalculado)]);
    await exito('PATCH', `/api/costos/${costos.id}/items/${delSistema.id}`, jwt.rec, { precioUnitario: dinero(delSistema.precioCalculado), motivo: 'Vuelve al precio calculado' });
    await rechazado('PATCH', `/api/costos/${costos.id}/adelanto`, jwt.rec, { porcentajeAdelanto: 40 }, [400]);
    const con60 = await exito('PATCH', `/api/costos/${costos.id}/adelanto`, jwt.rec, { porcentajeAdelanto: 60 });
    igual(dinero(con60.montoAdelantoRequerido), Math.round(dinero(con60.subtotal) * 60) / 100);
    await exito('PATCH', `/api/costos/${costos.id}/adelanto`, jwt.rec, { porcentajeAdelanto: 50 });
    await rechazado('POST', `/api/costos/${costos.id}/items/inexistente/mantener`, jwt.rec, undefined, [404]);
  });
  await prueba('confirmar los costos los vuelve inmutables; sin confirmar no se crea la confirmación y se rechazan datos inválidos', async () => {
    const costos = await exito('GET', `${rutaCostos}/vigente`, jwt.rec);
    await rechazado('POST', `/api/costos/${costos.id}/confirmar`, jwt.des, {}, [403]);
    await rechazado('POST', rutaConfirmaciones, jwt.rec, {}, [409]);
    const objetivo = 211.5;
    const confirmados = await confirmarCostosPorTotal(objetivo);
    igual(confirmados.id, costos.id);
    verdadero(confirmados.confirmadoPorNombre && confirmados.confirmadoEn);
    await rechazado('POST', `/api/costos/${costos.id}/confirmar`, jwt.rec, {}, [409]);
    await rechazado('POST', `/api/costos/${costos.id}/items`, jwt.rec, { tipo: 'ADICIONAL', descripcion: 'Tarde', cantidad: 1, precioUnitario: 1, motivo: 'x' }, [409]);
    await rechazado('PATCH', `/api/costos/${costos.id}/adelanto`, jwt.rec, { porcentajeAdelanto: 55 }, [409]);
    await rechazado('POST', `${rutaCostos}/calcular`, jwt.rec, {}, [409]);

    await rechazado('POST', rutaConfirmaciones, jwt.dis, {}, [403]);
    await rechazado('POST', rutaConfirmaciones, jwt.ope, {}, [403]);
    await rechazado('POST', rutaConfirmaciones, jwt.rec, { campoExtra: 1 }, [400]);
    await rechazado('POST', rutaConfirmaciones, jwt.rec, { items: [{ tipo: 'PRODUCTO', cantidad: 1, precioUnitario: 5 }] }, [400]);
    await rechazado('POST', '/api/pedidos/inexistente/confirmaciones', jwt.rec, {}, [404]);
    await rechazado('POST', rutaProformas, jwt.des, {}, [403]);
  });
  await prueba('borrador de la confirmación desde los costos confirmados: sin ítems propios ni edición', async () => {
    confirmacion1 = await exito('POST', rutaConfirmaciones, jwt.rec, {});
    igual([confirmacion1.estado, confirmacion1.tipo, confirmacion1.version], ['BORRADOR', 'CONFIRMACION', 1]);
    igual(dinero(confirmacion1.subtotal), 211.5);
    igual(dinero(confirmacion1.porcentajeAdelanto), 50);
    igual(dinero(confirmacion1.montoAdelantoRequerido), 105.75);
    igual(dinero(confirmacion1.adelantoExigido), 105.75);
    igual([confirmacion1.numeroCotizacion, confirmacion1.canalFirma, confirmacion1.firmadoPorNombre, confirmacion1.fechaAceptacion, confirmacion1.canalAceptacion], [null, null, null, null, null]);
    const costos = await exito('GET', `${rutaCostos}/vigente`, jwt.rec);
    igual(confirmacion1.costos.id, costos.id);
    verdadero(confirmacion1.items.length >= costos.items.length, 'copia las líneas de los costos confirmados');
    igual(confirmacion1.items.reduce((suma: number, item: any) => suma + dinero(item.subtotal), 0), 211.5);
    const vigentes: any[] = await dueno.$queryRaw`SELECT b.tipo, vb.id FROM "VersionBloque" vb JOIN "BloquePedido" b ON b.id = vb."bloqueId" WHERE b."pedidoId" = ${pedido.id} AND vb.numero = (SELECT MAX(numero) FROM "VersionBloque" WHERE "bloqueId" = b.id)`;
    igual(confirmacion1.cierreDiseno.id, vigentes.find((v) => v.tipo === 'DISENO').id);
    igual(confirmacion1.cierreLista.id, vigentes.find((v) => v.tipo === 'LISTA').id);
    await rechazado('GET', `/api/proformas/${confirmacion1.id}`, jwt.rec, undefined, [404]);
    verdadero((await exito('GET', rutaConfirmaciones, jwt.rec)).some((x: any) => x.id === confirmacion1.id));
    igual((await exito('GET', `/api/confirmaciones/${confirmacion1.id}`, jwt.rec)).id, confirmacion1.id);
    await rechazado('GET', rutaConfirmaciones, jwt.des, undefined, [403]);
    await rechazado('PATCH', `/api/confirmaciones/${confirmacion1.id}`, jwt.rec, { porcentajeAdelanto: 60 }, [404]);
  });
  await prueba('sin confirmación firmada no hay pagos', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 10, medio: 'EFECTIVO' }, [400]);
  });
  await prueba('documento del borrador: precios, cantidades, lista nominal por diseño y entrega vacía', async () => {
    await rechazado('GET', '/api/confirmaciones/inexistente/documento', jwt.rec, undefined, [404]);
    await rechazado('GET', `/api/confirmaciones/${confirmacion1.id}/documento`, jwt.dis, undefined, [403]);
    await rechazado('GET', `/api/proformas/${confirmacion1.id}/documento`, jwt.rec, undefined, [404]);
    await rechazado('GET', `/api/confirmaciones/${confirmacion1.id}/documento`, jwt.des, undefined, [403]);
    const d = await exito('GET', `/api/confirmaciones/${confirmacion1.id}/documento`, jwt.rec);
    igual([d.estado, d.emitidaEn], ['BORRADOR', null]);
    igual(d.codigoPedido, pedido.codigo);
    verdadero(d.titulo.startsWith('CONFIRMACIÓN PEDIDO - '));
    igual([d.precios.total, d.precios.inicial, d.precios.saldo, d.precios.porcentajeAdelanto], ['211.50', '105.75', '105.75', '50.00']);
    verdadero(d.precios.lineas.length === confirmacion1.items.length && d.precios.lineas.every((l: any) => Array.isArray(l.desglose)));
    verdadero(d.cantidad.texto.length > 0 && d.cantidad.detalle.length > 0, 'resume la cantidad desde la Lista congelada');
    verdadero(d.cantidad.totales && d.cantidad.totales.contratadas > 0, 'distingue las cantidades contratada, regalos, muestras y total a preparar');
    verdadero(Array.isArray(d.regalos), 'informa los regalos acordados');
    verdadero(d.listaNominal.length > 0 && d.listaNominal.every((b: any) => b.filas.length > 0), 'una tabla nominal por diseño');
    verdadero(d.listaNominal[0].filas.every((fila: any) => fila.talla && fila.nombre && fila.numero && fila.prenda && fila.corte));
    igual(d.entrega, { modalidad: null, persona: null, telefono: null, lugar: null, provincia: null, distrito: null });
    igual([d.indicacionesCliente, d.fechaEntrega === null || typeof d.fechaEntrega === 'string'], [null, true]);
  });
  await prueba('emitir guarda el PDF adjunto, no pide datos de la empresa ni de entrega y vuelve inmutable la confirmación', async () => {
    await rechazado('POST', `/api/confirmaciones/${confirmacion1.id}/emitir`, jwt.rec, undefined, [400]);
    igual(await campoDe('Proforma', confirmacion1.id, 'estado'), 'BORRADOR');
    confirmacion1 = await exito('POST', `/api/confirmaciones/${confirmacion1.id}/emitir`, jwt.rec, pdf());
    igual([confirmacion1.estado, confirmacion1.numeroCotizacion], ['GENERADA', null]);
    verdadero((await campoDe('Proforma', confirmacion1.id, 'pdfGeneradoUrl'))?.startsWith('storage://sipes-proformas/'));
    verdadero(!('pdfGeneradoUrl' in confirmacion1) && !('emitidaPorId' in confirmacion1), 'la respuesta no expone referencias internas');
    igual(await campoDe('Proforma', confirmacion1.id, 'emitidaPorId'), usuarios.rec.id);
    verdadero(f.ultimoPdf()?.equals(PDF), 'se guarda el PDF que adjuntó el frontend');
    await rechazado('POST', `/api/confirmaciones/${confirmacion1.id}/emitir`, jwt.rec, undefined, [409]);
    verdadero((await exito('GET', `/api/confirmaciones/${confirmacion1.id}/pdf`, jwt.rec)).url);
    await rechazado('GET', `/api/confirmaciones/${confirmacion1.id}/pdf?firmada=true`, jwt.rec, undefined, [404]);
    const congelado = await exito('GET', `/api/confirmaciones/${confirmacion1.id}/documento`, jwt.rec);
    igual([congelado.estado, congelado.precios.total], ['GENERADA', '211.50']);
  });
  await prueba('con una confirmación activa, otra no se crea sin indicar cuál reemplaza; Despacho no accede a la gestión de confirmaciones', async () => {
    await rechazado('POST', rutaConfirmaciones, jwt.des, {}, [403]);
    const otra = await exito('POST', rutaConfirmaciones, jwt.rec, {});
    igual(otra.version, 2);
    await rechazado('POST', `/api/confirmaciones/${otra.id}/emitir`, jwt.des, pdf(), [403]);
    await rechazado('POST', `/api/confirmaciones/${otra.id}/emitir`, jwt.rec, pdf(), [409]);
    await rechazado('POST', `/api/confirmaciones/${otra.id}/anular`, jwt.des, { motivo: 'Despacho no anula' }, [403]);
    const anulada = await exito('POST', `/api/confirmaciones/${otra.id}/anular`, jwt.rec, { motivo: 'Borrador de prueba' });
    igual(anulada.estado, 'ANULADA');
    await rechazado('POST', `/api/confirmaciones/${otra.id}/emitir`, jwt.rec, undefined, [409]);
  });
  await prueba('firmar es de Recepción y Administración: pide nombre, DNI de 8 dígitos, canal y fecha de aceptación', async () => {
    const firmar = `/api/confirmaciones/${confirmacion1.id}/firmar`;
    await rechazado('POST', firmar, jwt.des, { metodo: 'BOTON', ...aceptacion() }, [403]);
    await rechazado('POST', firmar, jwt.dis, { metodo: 'BOTON', ...aceptacion() }, [403]);
    await rechazado('POST', firmar, jwt.rec, {}, [400]);
    await rechazado('POST', firmar, jwt.rec, { metodo: 'BOTON' }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), nombre: undefined }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), dni: undefined }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), dni: '1234567' }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), dni: '1234567A' }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), canalAceptacion: undefined }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), canalAceptacion: 'TELEPATIA' }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), fechaAceptacion: undefined }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), fechaAceptacion: 'ayer' }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), fechaAceptacion: '2999-01-01' }, [400]);
    await rechazado('POST', firmar, jwt.rec, { ...aceptacion(), fechaAceptacion: '2000-01-01' }, [400]);
    const conArchivoAjeno = archivo('archivo', 'firma.png', 'image/png', Buffer.from('no es una imagen'));
    for (const [campo, valor] of Object.entries(aceptacion())) conArchivoAjeno.append(campo, valor);
    await rechazado('POST', firmar, jwt.rec, conArchivoAjeno, [400]);
    igual(await campoDe('Proforma', confirmacion1.id, 'estado'), 'GENERADA');
    igual((await exito('GET', `/api/confirmaciones/${confirmacion1.id}/documento`, jwt.rec)).firma, null);
    confirmacion1 = await exito('POST', firmar, jwt.rec, { metodo: 'BOTON', ...aceptacion(), telefono: '999888777' });
    igual([confirmacion1.estado, confirmacion1.canalFirma, confirmacion1.firmadoPorNombre, confirmacion1.firmadoPorDni, confirmacion1.firmadoPorTelefono], ['FIRMADA', 'BOTON', 'Juan Pérez', '12345678', '999888777']);
    igual(confirmacion1.canalAceptacion, 'WHATSAPP');
    verdadero(confirmacion1.fechaAceptacion && confirmacion1.confirmadaEn);
    igual(await campoDe('Proforma', confirmacion1.id, 'pdfFirmadoUrl'), null);
    igual(await campoDe('Proforma', confirmacion1.id, 'confirmadaPorId'), usuarios.rec.id);
    const documentoFirmado = await exito('GET', `/api/confirmaciones/${confirmacion1.id}/documento`, jwt.rec);
    igual([documentoFirmado.firma.nombre, documentoFirmado.firma.dni, documentoFirmado.firma.canalAceptacion], ['Juan Pérez', '12345678', 'WHATSAPP']);
    await rechazado('POST', firmar, jwt.rec, { metodo: 'BOTON', ...aceptacion() }, [409]);
    await rechazado('POST', `/api/confirmaciones/${confirmacion1.id}/anular`, jwt.rec, { motivo: 'Ya firmada' }, [409]);
  });
  await prueba('el PDF firmado de una confirmación firmada con nombre y DNI se sube una sola vez y solo Recepción y Administración', async () => {
    await rechazado('POST', `/api/confirmaciones/${confirmacion1.id}/pdf-firmado`, jwt.des, pdf(), [403]);
    await rechazado('POST', `/api/confirmaciones/${confirmacion1.id}/pdf-firmado`, jwt.rec, undefined, [400]);
    const conPdf = await exito('POST', `/api/confirmaciones/${confirmacion1.id}/pdf-firmado`, jwt.rec, pdf());
    igual([conPdf.estado, conPdf.tienePdfFirmado], ['FIRMADA', true]);
    await rechazado('POST', `/api/confirmaciones/${confirmacion1.id}/pdf-firmado`, jwt.rec, pdf(), [409]);
    confirmacion1 = conPdf;
  });
  await prueba('firmada pero sin adelanto el pedido no avanza; el primer pago se registra contra la confirmación firmada', async () => {
    await irAEnDiseno([400, 409]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.dis, { monto: 10, medio: 'EFECTIVO' }, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 0, medio: 'EFECTIVO' }, [400]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 5000, medio: 'EFECTIVO' }, [400]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 10, medio: 'BITCOIN' }, [400]);
    const r = await exito('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 105.75, medio: 'YAPE', numeroOperacion: 'OP-1' });
    igual(r.pago.proformaId, confirmacion1.id);
    igual(r.pago.registradoPorNombre, usuarios.rec.nombre);
    igual([dinero(r.resumen.pagado), r.resumen.adelantoCompleto, dinero(r.resumen.saldo), r.resumen.comercialCerrado], [105.75, true, 105.75, false]);
    igual([r.resumen.confirmacionActiva.id, r.resumen.proformaActiva], [confirmacion1.id, null]);
    igual([dinero(r.resumen.adelantoRequerido), dinero(r.resumen.adelantoPendiente), dinero(r.resumen.excedente)], [105.75, 0, 0]);
  });
  await prueba('reabrir Lista reemplaza la confirmación y los costos sin tocar los pagos; los ajustes quedan pendientes de revisar', async () => {
    await exito('POST', `/api/pedidos/${pedido.id}/bloques/LISTA/reabrir`, jwt.rec, { motivoReapertura: 'El cliente agrega una prenda' });
    const filas: any[] = await dueno.$queryRaw`SELECT version, estado, tipo FROM "Proforma" WHERE "pedidoId" = ${pedido.id} ORDER BY version`;
    igual(filas.map((fila) => [fila.estado, fila.tipo]), [['REEMPLAZADA', 'CONFIRMACION'], ['ANULADA', 'CONFIRMACION']]);
    const costosFilas: any[] = await dueno.$queryRaw`SELECT version, estado FROM "CostosPedido" WHERE "pedidoId" = ${pedido.id} ORDER BY version`;
    igual(costosFilas.map((fila) => fila.estado), ['REEMPLAZADO']);
    igual(await estadoPedido(), 'EN_RECOLECCION');
    const pagos: any[] = await dueno.$queryRaw`SELECT "proformaId" FROM "Pago" WHERE "pedidoId" = ${pedido.id}`;
    igual(pagos.map((p) => p.proformaId), [confirmacion1.id]);
    await exito('POST', `/api/pedidos/${pedido.id}/bloques/LISTA/cerrar`, jwt.rec, { motivo: 'Lista corregida' });
    await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_REVISION' });

    const recalculados = await exito('GET', `${rutaCostos}/vigente`, jwt.rec);
    igual([recalculados.estado, recalculados.version, recalculados.creadoPorNombre], ['BORRADOR', 2, usuarios.rec.nombre]);
    verdadero(recalculados.aviso, 'avisa que los datos cambiaron');
    igual(dinero(recalculados.porcentajeAdelanto), 50);
    const pendientes = recalculados.items.filter((i: any) => i.pendienteRevision);
    verdadero(pendientes.length > 0 && pendientes.every((i: any) => i.origen === 'AJUSTE'), 'conserva los ajustes de Recepción como pendientes');
    igual(recalculados.requiereRevision, true);
    await rechazado('POST', `/api/costos/${recalculados.id}/confirmar`, jwt.rec, { advertenciasRevisadas: true }, [400]);
    await rechazado('POST', rutaConfirmaciones, jwt.rec, {}, [409]);
  });
  await prueba('la confirmación nueva sale de los costos recalculados y confirmados y usa los cierres nuevos', async () => {
    await confirmarCostosPorTotal(221.5);
    confirmacion2 = await exito('POST', rutaConfirmaciones, jwt.rec, {});
    igual([confirmacion2.version, dinero(confirmacion2.subtotal)], [3, 221.5]);
    verdadero(confirmacion2.cierreLista.id !== confirmacion1.cierreLista.id, 'debe apuntar al cierre nuevo de Lista');
    igual(confirmacion2.costos.version, 2);
    confirmacion2 = await exito('POST', `/api/confirmaciones/${confirmacion2.id}/emitir`, jwt.rec, pdf());
    igual(confirmacion2.estado, 'GENERADA');
    await rechazado('POST', `/api/confirmaciones/${confirmacion2.id}/rechazar`, jwt.des, { motivo: 'Despacho no rechaza' }, [403]);
    const rechazada2 = await exito('POST', `/api/confirmaciones/${confirmacion2.id}/rechazar`, jwt.rec, { motivo: 'El cliente pidió revisar el borrador' });
    igual(rechazada2.estado, 'RECHAZADA');
    await rechazado('POST', `/api/confirmaciones/${confirmacion2.id}/firmar`, jwt.rec, { metodo: 'BOTON', ...aceptacion() }, [409]);
    confirmacion3 = await exito('POST', rutaConfirmaciones, jwt.rec, {});
    await rechazado('POST', `/api/confirmaciones/${confirmacion3.id}/emitir`, jwt.rec, archivo('pdf', 'documento.pdf', 'application/pdf', PNG), [400]);
    igual(await campoDe('Proforma', confirmacion3.id, 'estado'), 'BORRADOR');
    confirmacion3 = await exito('POST', `/api/confirmaciones/${confirmacion3.id}/emitir`, jwt.rec, pdf());
    igual([await campoDe('Proforma', confirmacion3.id, 'numeroCotizacion'), confirmacion3.estado], [null, 'GENERADA']);
    const filas: any[] = await dueno.$queryRaw`SELECT version, estado FROM "Proforma" WHERE "pedidoId" = ${pedido.id} AND version >= 3 ORDER BY version`;
    igual(filas.map((fila) => fila.estado), ['RECHAZADA', 'GENERADA']);
  });
  await prueba('firmada con captura: nombre y DNI siguen siendo obligatorios; el adelanto es el 50 % del nuevo total y los pagos anteriores cuentan', async () => {
    await irAEnDiseno([400, 409]);
    const firmar = `/api/confirmaciones/${confirmacion3.id}/firmar`;
    const sinNombre = archivo('archivo', 'firma.png', 'image/png', PNG);
    sinNombre.append('canalAceptacion', 'WHATSAPP');
    sinNombre.append('fechaAceptacion', new Date().toISOString());
    await rechazado('POST', firmar, jwt.rec, sinNombre, [400]);
    confirmacion3 = await exito('POST', firmar, jwt.rec, captura());
    igual([confirmacion3.estado, confirmacion3.canalFirma, confirmacion3.firmadoPorNombre, confirmacion3.firmadoPorDni], ['FIRMADA', 'CAPTURA', 'Juan Pérez', '12345678']);
    verdadero((await campoDe('Proforma', confirmacion3.id, 'pdfFirmadoUrl'))?.startsWith('storage://sipes-proformas/'));
    const antes = await comercial();
    igual(antes.confirmacionActiva.id, confirmacion3.id);
    igual([dinero(antes.confirmacionActiva.montoAdelantoRequerido), dinero(antes.confirmacionActiva.adelantoExigido)], [110.75, 110.75]);
    igual([antes.adelantoCompleto, dinero(antes.pagado), dinero(antes.adelantoPendiente), dinero(antes.saldo)], [false, 105.75, 5, 115.75]);
  });
  await prueba('el segundo pago con comprobante se registra contra la confirmación nueva y completa el adelanto', async () => {
    const formulario = archivo('comprobante', 'voucher.png', 'image/png', PNG);
    formulario.append('monto', '5');
    formulario.append('medio', 'TRANSFERENCIA');
    const r = await exito('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, formulario);
    igual(r.pago.proformaId, confirmacion3.id);
    verdadero((await campoDe('Pago', r.pago.id, 'comprobanteUrl'))?.startsWith('storage://sipes-proformas/'));
    igual([r.resumen.adelantoCompleto, dinero(r.resumen.pagado)], [true, 110.75]);
    const lista = await exito('GET', `/api/pedidos/${pedido.id}/pagos`, jwt.rec);
    igual(lista.length, 2);
    verdadero((await exito('GET', `/api/pedidos/${pedido.id}/pagos/${r.pago.id}/comprobante`, jwt.rec)).url);
    await rechazado('GET', `/api/pedidos/${pedido.id}/pagos/${lista[0].id}/comprobante`, jwt.rec, undefined, [409]);
  });
  await prueba('datos de la empresa: solo el administrador los guarda; sin ellos la proforma opcional no se emite', async () => {
    proforma = await exito('POST', rutaProformas, jwt.rec, {});
    igual([proforma.tipo, proforma.estado, dinero(proforma.subtotal)], ['PROFORMA', 'BORRADOR', 221.5]);
    verdadero((await exito('GET', rutaProformas, jwt.rec)).some((x: any) => x.id === proforma.id));
    igual((await exito('GET', `/api/proformas/${proforma.id}`, jwt.rec)).id, proforma.id);
    await rechazado('PATCH', `/api/proformas/${proforma.id}`, jwt.rec, { porcentajeAdelanto: 55 }, [404]);
    await rechazado('POST', `${rutaProformas}/automatica`, jwt.rec, {}, [404]);
    await rechazado('GET', '/api/configuracion/empresa', jwt.rec, undefined, [403]);
    await rechazado('GET', '/api/configuracion/empresa', jwt.adm, undefined, [404]);
    await rechazado('GET', `/api/proformas/${proforma.id}/documento`, jwt.rec, undefined, [409]);
    await rechazado('POST', `/api/proformas/${proforma.id}/emitir`, jwt.rec, undefined, [409]);
    const datos = {
      razonSocial: 'Titular de prueba', numeroCuenta: '000-0000000', cci: '000 000 00000000000 00', telefono: '+51 900 000 000',
      instagram: '@prueba', servicioPorDefecto: 'Diseño y confección de camisetas personalizadas',
      tiempoEntrega: '7 días hábiles', inicioProyecto: 'Una vez confirmado el anticipo',
    };
    await rechazado('PUT', '/api/configuracion/empresa', jwt.rec, datos, [403]);
    await rechazado('PUT', '/api/configuracion/empresa', jwt.adm, { ...datos, cci: '' }, [400]);
    await rechazado('PUT', '/api/configuracion/empresa', jwt.adm, { ...datos, igvPorcentaje: 150 }, [400]);
    const guardada = await exito('PUT', '/api/configuracion/empresa', jwt.adm, datos);
    igual([guardada.igvPorcentaje, guardada.igvIncluido], ['18.00', false]);
    igual((await exito('GET', '/api/configuracion/empresa', jwt.adm)).telefono, '+51 900 000 000');
  });
  await prueba('documento de la proforma: líneas, totales sin IGV y datos vigentes de la empresa', async () => {
    await rechazado('GET', '/api/proformas/inexistente/documento', jwt.rec, undefined, [404]);
    await rechazado('GET', `/api/proformas/${proforma.id}/documento`, jwt.dis, undefined, [403]);
    await rechazado('GET', `/api/proformas/${confirmacion3.id}/documento`, jwt.rec, undefined, [404]);
    const d = await exito('GET', `/api/proformas/${proforma.id}/documento`, jwt.rec);
    igual([d.estado, d.numeroCotizacion, d.emitidaEn], ['BORRADOR', null, null]);
    verdadero(/^\d{2,}$/.test(d.numeroCotizacionPropuesto), 'un borrador propone el próximo número de cotización');
    igual([d.codigoPedido, d.version], [pedido.codigo, proforma.version]);
    verdadero(d.lineas.length === proforma.items.length && d.lineas.every((l: any) => Array.isArray(l.desglose)));
    igual([d.totales.igv.incluido, d.totales.igv.porcentaje, d.totales.total], [false, '18.00', d.totales.subtotal]);
    igual(d.metodosPago, [{ titular: 'Titular de prueba', numeroCuenta: '000-0000000', cci: '000 000 00000000000 00' }]);
    igual(d.entrega, { tiempo: '7 días hábiles', inicio: 'Una vez confirmado el anticipo' });
  });
  await prueba('la proforma opcional lleva número de cotización correlativo, se envía y no se firma', async () => {
    const borrador = await exito('GET', `/api/proformas/${proforma.id}/documento`, jwt.rec);
    const propuesto = Number(borrador.numeroCotizacionPropuesto);
    const contador = async () => Number((await dueno.$queryRaw`SELECT valor FROM "ContadorGlobal" WHERE clave = 'proforma_cotizacion'` as any[])[0].valor);
    const antes = await contador();
    verdadero(propuesto === antes + 1, 'la propuesta es el siguiente del contador y no lo reserva');
    const conNumeroAjeno = pdf();
    conNumeroAjeno.append('numeroCotizacion', String(propuesto + 5));
    const choque = await rechazado('POST', `/api/proformas/${proforma.id}/emitir`, jwt.rec, conNumeroAjeno, [409]);
    igual(choque.cuerpo.numeroEsperado, borrador.numeroCotizacionPropuesto);
    igual([await campoDe('Proforma', proforma.id, 'estado'), await contador()], ['BORRADOR', antes]);
    const conNumeroCero = pdf();
    conNumeroCero.append('numeroCotizacion', '0');
    await rechazado('POST', `/api/proformas/${proforma.id}/emitir`, jwt.rec, conNumeroCero, [400]);
    const conNumeroPropio = pdf();
    conNumeroPropio.append('numeroCotizacion', String(propuesto));
    proforma = await exito('POST', `/api/proformas/${proforma.id}/emitir`, jwt.rec, conNumeroPropio);
    igual([proforma.estado, await campoDe('Proforma', proforma.id, 'numeroCotizacion')], ['GENERADA', propuesto]);
    verdadero((await exito('GET', `/api/proformas/${proforma.id}/pdf`, jwt.rec)).url);
    await rechazado('GET', `/api/proformas/${proforma.id}/pdf?firmada=true`, jwt.rec, undefined, [404]);
    await exito('PUT', '/api/configuracion/empresa', jwt.adm, {
      razonSocial: 'Otro titular', numeroCuenta: '111-1111111', cci: '111 111 11111111111 11', telefono: '+51 911 111 111', instagram: '@otro',
      servicioPorDefecto: 'Otro servicio', tiempoEntrega: '10 días', inicioProyecto: 'Al pagar',
    });
    const congelado = await exito('GET', `/api/proformas/${proforma.id}/documento`, jwt.rec);
    igual([congelado.estado, Number(congelado.numeroCotizacion), congelado.contacto.telefono, congelado.metodosPago[0].titular], ['GENERADA', propuesto, '+51 900 000 000', 'Titular de prueba']);
    igual([congelado.entrega.tiempo, congelado.numeroCotizacionPropuesto], ['7 días hábiles', null]);
    proforma = await exito('POST', `/api/proformas/${proforma.id}/enviar`, jwt.rec);
    igual(proforma.estado, 'ENVIADA');
    await rechazado('POST', `/api/proformas/${proforma.id}/firmar`, jwt.rec, undefined, [409]);
    await rechazado('POST', `/api/proformas/${confirmacion3.id}/enviar`, jwt.rec, undefined, [404]);
    await rechazado_sql(
      () => dueno.$executeRaw`UPDATE "Proforma" SET estado = 'FIRMADA'::"EstadoProforma", "canalFirma" = 'CAPTURA'::"CanalFirmaConfirmacion", "pdfFirmadoUrl" = 'x', "confirmadaPorId" = ${usuarios.rec.id}, "confirmadaEn" = CURRENT_TIMESTAMP WHERE id = ${proforma.id}`,
      /proforma_solo_confirmacion_se_firma|proforma_firma_coherente/i,
    );
    const resumen = await comercial();
    igual([resumen.confirmacionActiva.id, resumen.proformaActiva.id, resumen.proformaActiva.estado], [confirmacion3.id, proforma.id, 'ENVIADA']);
    const rechazada = await exito('POST', `/api/proformas/${proforma.id}/rechazar`, jwt.rec, { motivo: 'El cliente prefirió solo la confirmación' });
    igual(rechazada.estado, 'RECHAZADA');
  });
  await prueba('una proforma opcional nueva sale de los mismos costos confirmados y se puede anular', async () => {
    const otra = await exito('POST', rutaProformas, jwt.rec, {});
    igual([otra.tipo, otra.estado, dinero(otra.subtotal), otra.costos.id], ['PROFORMA', 'BORRADOR', 221.5, confirmacion3.costos.id]);
    const anulada = await exito('POST', `/api/proformas/${otra.id}/anular`, jwt.rec, { motivo: 'Solo era una prueba' });
    igual(anulada.estado, 'ANULADA');
  });

  const proforma3 = confirmacion3;
  Object.assign(f.datos, { dinero, proforma3, comercial });
}
