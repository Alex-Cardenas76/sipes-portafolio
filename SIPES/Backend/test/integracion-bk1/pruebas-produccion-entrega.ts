import { Flujo, PNG, URL_APP, archivo, consultarRegistroCambio, exito, http, igual, prueba, rechazado, rechazado_sql, verdadero } from './infraestructura-flujo';
import { PrismaClient } from '@prisma/client';
import { registrarPruebasEnvioAgencia, registrarPruebasTomarPreparacion } from './pruebas-entrega-notificaciones';
import { registrarPruebasNestingPartes, registrarPruebasPreparacionPartes } from './pruebas-preparacion-partes';

export async function registrarPruebasProduccionEntrega(f: Flujo) {
  const { dueno, jwt, usuarios, campoDe } = f;
  const { valorDry, valorMicro, corteFem, pedido, diseno, prenda1, pedidoB, dinero, proforma3, comercial } = f.datos;

  console.log('--- BK3: Entrega');
  await prueba('modalidad de entrega: recojo sin datos de despacho y envío con los siete campos', async () => {
    await rechazado('GET', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, undefined, [404]);
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.dis, { modalidad: 'RECOJO_EN_LOCAL' }, [403]);
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'RECOJO_EN_LOCAL', ciudad: 'Lima' }, [400]);
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'ENVIO_LOCAL', nombreCompleto: 'Ana Ruiz' }, [400]);
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'ENVIO_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '1', celular: '9', ciudad: 'Lima', agencia: 'Olva', referencia: 'Casa', correo: 'no-es-correo' }, [400]);
    const envio = await exito('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'ENVIO_PROVINCIA', nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: '999888777', departamento: 'Arequipa', provincia: 'Arequipa', distrito: 'Yanahuara', ciudad: 'Arequipa', agencia: 'Olva', referencia: 'Av. Ejército 100', correo: 'ana@correo.com' });
    igual(envio.modalidad, 'ENVIO_PROVINCIA');
    const conDireccion = await exito('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'ENVIO_PROVINCIA', nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: '999888777', departamento: 'Arequipa', provincia: 'Arequipa', distrito: 'Yanahuara', ciudad: 'Arequipa', agencia: 'Olva', direccion: 'Av. Ejército 100, Yanahuara', referencia: 'Frente al parque', correo: 'ana@correo.com', codigoRecojo: '1212' });
    igual([conDireccion.direccion, conDireccion.codigoRecojo, conDireccion.numeroGuia, conDireccion.claveEntregadaEn], ['Av. Ejército 100, Yanahuara', '1212', null, null]);
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'RECOJO_EN_LOCAL', direccion: 'Calle 1' }, [400]);
    const sinCorreo = await exito('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'ENVIO_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', celular: '999888777', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ciudad: 'Lima', agencia: 'MOTORIZADO LIMA', referencia: 'Casa azul' });
    igual([sinCorreo.correo, sinCorreo.direccion], [null, null]);
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'RECOJO_EN_LOCAL', correo: 'ana@correo.com' }, [400]);
    await rechazado_sql(() => dueno.$executeRaw`UPDATE "DatosEntrega" SET agencia = NULL WHERE "pedidoId" = ${pedido.id}`, /datos_entrega_modalidad_coherente/i);
    const recojo = await exito('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678' });
    igual([recojo.modalidad, recojo.ciudad, recojo.dni, recojo.direccion, recojo.codigoRecojo], ['RECOJO_EN_LOCAL', null, '12345678', null, null]);
    igual((await exito('GET', `/api/pedidos/${pedido.id}/entrega`, jwt.des)).modalidad, 'RECOJO_EN_LOCAL');
    await rechazado('GET', `/api/pedidos/${pedido.id}/entrega`, jwt.dis, undefined, [403]);
  });

  await prueba('guía de envío: solo en envíos, por Recepción o Despacho, y se muestra con la entrega', async () => {
    await rechazado('PATCH', `/api/pedidos/${pedido.id}/entrega/guia`, jwt.rec, { numeroGuia: 'G-1' }, [400]);
    await exito('PUT', `/api/pedidos/${pedidoB.id}/entrega`, jwt.rec, { modalidad: 'ENVIO_PROVINCIA', nombreCompleto: 'Julio Soto', dni: '29575451', celular: '935100596', departamento: 'Piura', provincia: 'Sullana', distrito: 'Bellavista', ciudad: 'Sullana', agencia: 'SHALOM', direccion: 'Bellavista, Sullana', referencia: 'Frente al mercado', correo: 'julio@correo.com', codigoRecojo: '7788' });
    await rechazado('PATCH', `/api/pedidos/${pedidoB.id}/entrega/guia`, jwt.dis, { numeroGuia: 'G-1' }, [403]);
    await rechazado('PATCH', `/api/pedidos/${pedidoB.id}/entrega/guia`, jwt.rec, { numeroGuia: '   ' }, [400]);
    await rechazado('PATCH', `/api/pedidos/${pedidoB.id}/entrega/guia`, jwt.rec, {}, [400]);
    const conGuia = await exito('PATCH', `/api/pedidos/${pedidoB.id}/entrega/guia`, jwt.rec, { numeroGuia: ' 5521-889034 ' }, [200]);
    igual(conGuia.numeroGuia, '5521-889034');
    const corregida = await exito('PATCH', `/api/pedidos/${pedidoB.id}/entrega/guia`, jwt.des, { numeroGuia: '5521-889035' }, [200]);
    igual(corregida.numeroGuia, '5521-889035');
    igual((await exito('GET', `/api/pedidos/${pedidoB.id}`, jwt.rec)).numeroGuia, '5521-889035');
    const cambios: any[] = await dueno.$queryRaw`SELECT "valorAnterior", "valorNuevo", "autorUsuarioId" FROM "RegistroCambio" WHERE "pedidoId" = ${pedidoB.id} AND entidad = 'Pedido' AND campo = 'numeroGuia' ORDER BY "creadoEn"`;
    igual(cambios.length, 2);
    igual(cambios[1].autorUsuarioId, usuarios.des.id);
  });
  await prueba('la clave de recojo no se entrega sin confirmación firmada ni con saldo pendiente', async () => {
    await rechazado('POST', `/api/pedidos/${pedidoB.id}/entrega/clave-entregada`, jwt.rec, undefined, [409]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/entrega/clave-entregada`, jwt.dis, undefined, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/entrega/clave-entregada`, jwt.rec, undefined, [400]);
    igual((await exito('GET', `/api/pedidos/${pedido.id}`, jwt.rec)).claveEntregadaEn, null);
  });

  console.log('--- BK3: Solicitudes de cambio y notificaciones');
  await prueba('pasar a EN_DISENO con adelanto completo', async () => {
    const r = await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_DISENO' });
    igual(r.estado, 'EN_DISENO');
  });
  await registrarPruebasTomarPreparacion({ prueba, exito, rechazado, igual, verdadero, jwt, pedidoId: pedido.id });
  let solicitud: any;
  await prueba('solicitud de cambio: nace ABIERTA, pasa a ATENDIDA y no se borra ni se repite', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/solicitudes-cambio`, jwt.ope, { descripcion: 'x', solicitanteNombre: 'y' }, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/solicitudes-cambio`, jwt.rec, { descripcion: 'Cambiar número', solicitanteNombre: 'Directora', prendaId: 'prenda-ajena' }, [400]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/solicitudes-cambio`, jwt.rec, { descripcion: '', solicitanteNombre: 'Directora' }, [400]);
    solicitud = await exito('POST', `/api/pedidos/${pedido.id}/solicitudes-cambio`, jwt.rec, { descripcion: 'Cambiar el número del jugador 1', solicitanteNombre: 'Directora', prendaId: prenda1.id });
    igual(solicitud.estado, 'ABIERTA');
    igual(solicitud.registradoPorNombre, usuarios.rec.nombre);
    igual((await exito('GET', `/api/pedidos/${pedido.id}/solicitudes-cambio?estado=ABIERTA`, jwt.ope)).length, 1);
    const atendida = await exito('POST', `/api/solicitudes-cambio/${solicitud.id}/atender`, jwt.dis);
    igual(atendida.estado, 'ATENDIDA');
    igual(atendida.atendidoPorNombre, usuarios.dis.nombre);
    verdadero(atendida.atendidoEn);
    await rechazado('POST', `/api/solicitudes-cambio/${solicitud.id}/atender`, jwt.dis, undefined, [409]);
    igual((await exito('GET', `/api/pedidos/${pedido.id}/solicitudes-cambio?estado=ABIERTA`, jwt.ope)).length, 0);
    await rechazado_sql(() => dueno.$executeRaw`DELETE FROM "SolicitudCambio" WHERE id = ${solicitud.id}`, /no se elimina|permission|denegado/i);
    await rechazado_sql(() => dueno.$executeRaw`UPDATE "SolicitudCambio" SET descripcion = 'otra' WHERE id = ${solicitud.id}`, /inmutable/i);
  });
  await prueba('una reapertura anterior al trabajo de Diseño no pide acuse ni avisa', async () => {
    const dis: any[] = await exito('GET', '/api/notificaciones?noLeidas=true', jwt.dis);
    const ope: any[] = await exito('GET', '/api/notificaciones?noLeidas=true', jwt.ope);
    verdadero(!dis.some((n) => n.tipo === 'BLOQUE_REABIERTO'), 'Diseño no recibe aviso de una reapertura que no exige acuse');
    verdadero(!ope.some((n) => n.tipo === 'BLOQUE_REABIERTO'), 'Producción no recibe avisos de reapertura');
    const rec: any[] = await exito('GET', '/api/notificaciones', jwt.rec);
    verdadero(!rec.some((n) => n.tipo === 'BLOQUE_REABIERTO'), 'el autor no se notifica a sí mismo');
  });

  console.log('--- BK3: Preparación de Producción');
  let preparacion: any;
  await prueba('crear el intento sobre los cierres vigentes; solo Diseño o Administración', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/preparaciones`, jwt.rec, undefined, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/preparaciones`, jwt.ope, undefined, [403]);
    preparacion = await exito('POST', `/api/pedidos/${pedido.id}/preparaciones`, jwt.dis);
    igual(preparacion.estado, 'BORRADOR');
    igual(preparacion.numero, 1);
    igual(preparacion.disenosPendientes.map((d: any) => d.id), [diseno.id]);
  });
  const partes = await registrarPruebasPreparacionPartes({
    prueba, exito, rechazado, igual, verdadero, archivo, png: PNG, jwt,
    pedidoId: pedido.id, preparacionId: preparacion.id, telaDryId: valorDry.id, telaMicroId: valorMicro.id,
  });

  console.log('--- BK3: Nesting');
  let nesting: any, nestingOtraTela: any;
  await prueba('crear nestings por tela con preview liviano opcional', async () => {
    await rechazado('POST', '/api/nestings', jwt.rec, { codigo: 'NST-1', telaId: valorDry.id, largoTotalCm: 1000 }, [403]);
    await rechazado('POST', '/api/nestings', jwt.dis, { codigo: 'NST-1', telaId: 'tela-inexistente', largoTotalCm: 1000 }, [400]);
    await rechazado('POST', '/api/nestings', jwt.dis, { codigo: 'NST-1', telaId: corteFem.id, largoTotalCm: 1000 }, [400]);
    const formulario = archivo('preview', 'nesting.png', 'image/png', PNG);
    formulario.append('codigo', 'NST-1');
    formulario.append('telaId', valorDry.id);
    formulario.append('largoTotalCm', '1000');
    nesting = await exito('POST', '/api/nestings', jwt.dis, formulario);
    igual([nesting.codigo, nesting.anchoImpresionCm, nesting.largoTotalCm], ['NST-1', 180, 1000]);
    igual(nesting.tienePreview, true);
    verdadero((await campoDe('Nesting', nesting.id, 'imagenPreviewUrl')).startsWith('storage://sipes-taller/'));
    igual((await exito('GET', `/api/nestings/${nesting.id}`, jwt.ope)).id, nesting.id);
    await rechazado('POST', '/api/nestings', jwt.dis, { codigo: 'NST-1', telaId: valorDry.id, largoTotalCm: 500 }, [409]);
    nestingOtraTela = await exito('POST', '/api/nestings', jwt.ope, { codigo: 'NST-2', telaId: valorMicro.id, largoTotalCm: 800, anchoImpresionCm: 160 });
    verdadero((await exito('GET', `/api/nestings/${nesting.id}/preview`, jwt.rec)).url);
  });
  await registrarPruebasNestingPartes({
    prueba, exito, rechazado, igual, verdadero, jwt, pedidoId: pedido.id, pedidoAjenoId: pedidoB.id, nesting, nestingOtraTela, partes,
  });

  console.log('--- BK3: Producción y cierre de Comercial');
  await prueba('COLA_PRODUCCION exige la preparación aprobada y la pide Diseño', async () => {
    await rechazado('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'COLA_PRODUCCION' }, [403]);
    const r = await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.dis, { estado: 'COLA_PRODUCCION' });
    igual(r.estado, 'COLA_PRODUCCION');
    await rechazado('POST', `/api/pedidos/${pedido.id}/preparaciones`, jwt.dis, undefined, [409]);
  });
  await prueba('pagos simultáneos nunca superan el subtotal', async () => {
    const respuestas = await Promise.all(Array.from({ length: 6 }, () => http('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 20, medio: 'EFECTIVO' })));
    verdadero(respuestas.every((r) => r.estado < 500), `estados ${respuestas.map((r) => r.estado)}`);
    igual(respuestas.filter((r) => r.estado === 201).length, 5, `estados ${respuestas.map((r) => r.estado)}`);
    verdadero(respuestas.filter((r) => r.estado !== 201).every((r) => r.estado === 400), 'el excedente se rechaza con 400');
    const suma: any[] = await dueno.$queryRaw`SELECT SUM(monto)::numeric AS total FROM "Pago" WHERE "pedidoId" = ${pedido.id}`;
    igual(dinero(suma[0].total), 210.75);
  });
  let pagoAnulado: any, anulacion: any;
  await prueba('anular un pago: contrapartida negativa con motivo, el original queda intacto', async () => {
    const lista = await exito('GET', `/api/pedidos/${pedido.id}/pagos`, jwt.rec);
    pagoAnulado = lista.find((p: any) => dinero(p.monto) === 20);
    verdadero(pagoAnulado, 'debe existir un pago de 20');
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.dis, { motivo: 'Monto digitado por error' }, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.ope, { motivo: 'Monto digitado por error' }, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.rec, {}, [400]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.rec, { motivo: 'x' }, [400]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.rec, { motivo: 'Monto digitado por error', monto: 5 }, [400]);
    await rechazado('POST', `/api/pedidos/${pedidoB.id}/pagos/${pagoAnulado.id}/anular`, jwt.rec, { motivo: 'Pago de otro pedido' }, [404]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/inexistente/anular`, jwt.rec, { motivo: 'Pago inexistente' }, [404]);
    const antes = await comercial();
    const r = await exito('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.rec, { motivo: 'Monto digitado por error' });
    anulacion = r.pago;
    igual(dinero(anulacion.monto), -20);
    igual(anulacion.anulaAPagoId, pagoAnulado.id);
    igual(anulacion.motivoAnulacion, 'Monto digitado por error');
    igual(anulacion.registradoPorNombre, usuarios.rec.nombre);
    igual(dinero(r.resumen.pagado), dinero(antes.pagado) - 20);
    igual(dinero(r.resumen.saldo), dinero(antes.saldo) + 20);
    const filas: any[] = await dueno.$queryRaw`SELECT monto::text AS monto, "anulaAPagoId" FROM "Pago" WHERE id = ${pagoAnulado.id}`;
    igual([dinero(filas[0].monto), filas[0].anulaAPagoId], [20, null], 'el pago original no se modifica');
  });
  await prueba('la lista de pagos marca el original como anulado y muestra el motivo', async () => {
    const lista = await exito('GET', `/api/pedidos/${pedido.id}/pagos`, jwt.rec);
    const original = lista.find((p: any) => p.id === pagoAnulado.id);
    igual(original.anulado, true);
    igual(original.anulacion.id, anulacion.id);
    igual(original.anulacion.motivo, 'Monto digitado por error');
    igual(lista.find((p: any) => p.id === anulacion.id).anulado, false);
  });
  await prueba('un pago no se anula dos veces y una anulación no se anula', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${pagoAnulado.id}/anular`, jwt.rec, { motivo: 'Segundo intento' }, [409]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${anulacion.id}/anular`, jwt.rec, { motivo: 'Anular la anulación' }, [409]);
  });
  await prueba('la base rechaza anulaciones incoherentes y la edición del historial', async () => {
    const appSql = new PrismaClient({ datasourceUrl: URL_APP });
    const cr = (monto: number, anula: string | null, motivo: string | null, id: string) => appSql.$executeRaw`INSERT INTO "Pago"(id,"pedidoId","proformaId",monto,medio,"registradoPorId","anulaAPagoId","motivoAnulacion") VALUES (${id},${pedido.id},${proforma3.id},${monto},'EFECTIVO'::"MedioPago",${usuarios.rec.id},${anula},${motivo})`;
    const vigentes = (await exito('GET', `/api/pedidos/${pedido.id}/pagos`, jwt.rec)).filter((p: any) => !p.anulado && dinero(p.monto) > 0);
    await rechazado_sql(() => cr(-5, vigentes[0].id, 'Monto distinto al original', 'x1'), /compensar exactamente/i);
    await rechazado_sql(() => cr(-20, pagoAnulado.id, 'Ya estaba anulado', 'x2'), /ya fue anulado|duplicate|único/i);
    await rechazado_sql(() => cr(-20, null, 'Negativo sin pago de origen', 'x3'), /pago_monto_coherente|check/i);
    await rechazado_sql(() => cr(-20, anulacion.id, 'Anular la anulación', 'x4'), /Una anulación no se puede anular/i);
    await rechazado_sql(() => cr(-dinero(vigentes[1].monto), vigentes[1].id, '', 'x5'), /pago_monto_coherente|check/i);
    await rechazado_sql(() => appSql.$executeRaw`UPDATE "Pago" SET monto = 1 WHERE id = ${pagoAnulado.id}`, /permission denied|permiso denegado|append-only/i);
    await rechazado_sql(() => appSql.$executeRaw`DELETE FROM "Pago" WHERE id = ${anulacion.id}`, /permission denied|permiso denegado|append-only/i);
    await appSql.$disconnect();
  });
  await prueba('tras anular se registra el pago correcto y el saldo vuelve al valor anterior', async () => {
    const r = await exito('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 20, medio: 'EFECTIVO', notas: 'Corrección del pago anulado' });
    igual(dinero(r.resumen.pagado), 210.75);
    igual(dinero(r.resumen.saldo), 10.75);
  });
  await prueba('saldar el subtotal antes de Producción no cierra Comercial', async () => {
    const r = await exito('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 10.75, medio: 'EFECTIVO' });
    igual(dinero(r.resumen.saldo), 0);
    igual(r.resumen.comercialCerrado, false);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 1, medio: 'EFECTIVO' }, [400]);
  });
  await prueba('iniciar Producción: solo el operario, desde la cola, y cierra Comercial con snapshot del sistema', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/produccion/iniciar`, jwt.dis, undefined, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/produccion/iniciar`, jwt.adm, undefined, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/produccion/finalizar`, jwt.ope, undefined, [409]);
    const simultaneas = await Promise.all([
      http('POST', `/api/pedidos/${pedido.id}/produccion/iniciar`, jwt.ope),
      http('POST', `/api/pedidos/${pedido.id}/produccion/iniciar`, jwt.ope),
      http('POST', `/api/pedidos/${pedido.id}/produccion/iniciar`, jwt.ope),
    ]);
    verdadero(simultaneas.every((s) => s.estado < 500), `estados ${simultaneas.map((s) => s.estado)}`);
    igual(simultaneas.filter((s) => s.estado === 201).length, 1, `estados ${simultaneas.map((s) => s.estado)}`);
    const r = simultaneas.find((s) => s.estado === 201).cuerpo;
    igual(r.estadoPedido, 'EN_PRODUCCION');
    igual(r.control.iniciadoPor.id, usuarios.ope.id);
    verdadero(r.control.iniciadoEn && !r.control.finalizadoEn);
    await rechazado('POST', `/api/pedidos/${pedido.id}/produccion/iniciar`, jwt.ope, undefined, [409]);
    const resumen = await comercial();
    igual(resumen.comercialCerrado, true);
    const v: any[] = await dueno.$queryRaw`SELECT vb."canalCierre", vb.contenido FROM "VersionBloque" vb JOIN "BloquePedido" b ON b.id = vb."bloqueId" WHERE b."pedidoId" = ${pedido.id} AND b.tipo = 'COMERCIAL'`;
    igual(v.length, 1);
    igual(v[0].canalCierre, 'SISTEMA');
    igual(v[0].contenido.datos.pagos.length, 10);
    const enSnapshot = v[0].contenido.datos.pagos.find((p: any) => p.id === anulacion.id);
    igual([enSnapshot.monto, enSnapshot.anulaAPagoId, enSnapshot.motivoAnulacion], ['-20.00', pagoAnulado.id, 'Monto digitado por error']);
    igual([v[0].contenido.datos.totales.subtotal, v[0].contenido.datos.totales.pagado, v[0].contenido.datos.totales.saldo], ['221.50', '221.50', '0.00']);
    igual(v[0].contenido.datos.proforma.id, proforma3.id);
    igual(Object.keys(v[0].contenido.datos).includes('entrega'), false);
  });
  await prueba('Comercial cerrado protege pagos y permite corregir entrega con motivo', async () => {
    await rechazado('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678' }, [400]);
    const corregida = await exito('PUT', `/api/pedidos/${pedido.id}/entrega`, jwt.rec, { modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678', motivoCambio: 'Confirmación del autorizado' });
    igual(corregida.nombreCompleto, 'Ana Ruiz');
    await rechazado_sql(() => dueno.$executeRaw`UPDATE "Proforma" SET "porcentajeAdelanto" = 10 WHERE id = ${proforma3.id}`, /Comercial está cerrado/i);
    await rechazado('POST', `/api/confirmaciones/${proforma3.id}/anular`, jwt.rec, {}, [409]);
    const lista = await exito('GET', `/api/pedidos/${pedido.id}/pagos`, jwt.rec);
    const vigente = lista.find((p: any) => !p.anulado && dinero(p.monto) > 0);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos/${vigente.id}/anular`, jwt.rec, { motivo: 'Comercial ya cerrado' }, [409]);
  });
  await prueba('finalizar Producción deja el pedido LISTO_PARA_ENTREGA y el recojo exige a Despacho con el DNI vigente', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/produccion/finalizar`, jwt.rec, undefined, [403]);
    const r = await exito('POST', `/api/pedidos/${pedido.id}/produccion/finalizar`, jwt.ope);
    igual(r.estadoPedido, 'LISTO_PARA_ENTREGA');
    verdadero(r.control.finalizadoEn);
    await rechazado('POST', `/api/pedidos/${pedido.id}/produccion/finalizar`, jwt.ope, undefined, [409]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/entregar`, jwt.dis, undefined, [403]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/entregar`, jwt.des, { dniVerificado: '00000000' }, [409]);
  });
  await registrarPruebasEnvioAgencia({ prueba, exito, rechazado, igual, verdadero, jwt, pedidoId: pedido.id });
  await prueba('un pedido con regalos acordados no se entrega sin registrar su entrega, y el registro respeta roles y reglas', async () => {
    const regalo = `/api/pedidos/${pedido.id}/entrega/regalo`;

    // La cinta de capitán se acuerda fuera de los bloques: no exige reabrir la Lista cerrada. La banderola se acordó en Preparación.
    await exito('PUT', `/api/pedidos/${pedido.id}/regalos`, jwt.rec, { regalos: [{ tipo: 'CINTA_CAPITAN', cantidad: 1 }, { tipo: 'BANDEROLA', cantidad: 1 }] });
    const pendiente = await exito('GET', regalo, jwt.rec);
    igual([pendiente.tieneRegalos, pendiente.pendiente, pendiente.entregado], [true, true, null]);
    igual(pendiente.acordados.map((a: any) => [a.tipo, a.cantidad]).sort(), [['BANDEROLA', 1], ['CINTA_CAPITAN', 1]]);

    await rechazado('POST', `/api/pedidos/${pedido.id}/entregar`, jwt.rec, undefined, [409]);
    await rechazado_sql(() => dueno.$executeRaw`UPDATE "Pedido" SET estado = 'ENTREGADO'::"EstadoPedido" WHERE id = ${pedido.id}`, /no admite la entrega sin registrar la entrega de los regalos/i);

    await rechazado('GET', regalo, jwt.dis, undefined, [403]);
    await rechazado('PUT', regalo, jwt.ope, { camisetasEntregadas: 0, cintasEntregadas: 1, banderolasEntregadas: 0 }, [403]);
    await rechazado('PUT', regalo, jwt.rec, { camisetasEntregadas: 0, cintasEntregadas: 0, banderolasEntregadas: 0 }, [400]);
    await rechazado('PUT', regalo, jwt.rec, { camisetasEntregadas: 0, cintasEntregadas: 2, banderolasEntregadas: 0 }, [400]);
    await rechazado('PUT', regalo, jwt.rec, { camisetasEntregadas: 1, cintasEntregadas: 1, banderolasEntregadas: 1 }, [400]);
    await rechazado('PUT', regalo, jwt.rec, { camisetasEntregadas: -1, cintasEntregadas: 1, banderolasEntregadas: 1 }, [400]);
    await rechazado('PUT', regalo, jwt.rec, { camisetasEntregadas: 0, cintasEntregadas: 'si', banderolasEntregadas: 1 }, [400]);
    await rechazado('PUT', regalo, jwt.rec, { camisetasEntregadas: 0, cintaEntregada: true, banderolaEntregada: true }, [400]);

    const registrado = await exito('PUT', regalo, jwt.des, { camisetasEntregadas: 0, cintasEntregadas: 1, banderolasEntregadas: 1 });
    igual([registrado.pendiente, registrado.entregado.cintasEntregadas, registrado.entregado.banderolasEntregadas], [false, 1, 1]);
    const corregido = await exito('PUT', regalo, jwt.rec, { camisetasEntregadas: 0, cintasEntregadas: 0, banderolasEntregadas: 0, observaciones: 'El cliente no recogió el regalo' });
    igual([corregido.entregado.cintasEntregadas, corregido.entregado.observaciones], [0, 'El cliente no recogió el regalo']);
    igual((await dueno.$queryRaw<any[]>`SELECT count(*)::int AS n FROM "EntregaRegalo" WHERE "pedidoId" = ${pedido.id}`)[0].n, 1);
  });
  await prueba('un envío lo confirma Recepción después de la agencia y el pedido queda entregado', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/entregar`, jwt.des, undefined, [403]);
    const entregado = await exito('POST', `/api/pedidos/${pedido.id}/entregar`, jwt.rec);
    igual(entregado.estado, 'ENTREGADO');
    const produccion = await exito('GET', `/api/pedidos/${pedido.id}/produccion`, jwt.rec);
    verdadero(produccion.control.finalizadoEn);
    verdadero((await exito('GET', `/api/registros-cambio?pedidoId=${pedido.id}&limit=5`, jwt.adm)).length > 0);
    await rechazado('POST', `/api/pedidos/${pedido.id}/pagos`, jwt.rec, { monto: 1, medio: 'EFECTIVO' }, [400, 409]);
    await rechazado('PATCH', `/api/pedidos/${pedido.id}/entrega/guia`, jwt.rec, { numeroGuia: 'G-9' }, [400, 409]);
  });

  const consultar = (condicion: string, ...valores: unknown[]) => consultarRegistroCambio(dueno, pedido.id, condicion, ...valores);

  console.log('--- BK3: Auditoría');
  await prueba('cada acción de BK3 quedó registrada con su actor', async () => {
    for (const [entidad, actor] of [
      ['Proforma', usuarios.rec.id], ['ProformaItem', usuarios.rec.id], ['Pago', usuarios.rec.id], ['DatosEntrega', usuarios.rec.id],
      ['PreparacionProduccion', usuarios.dis.id], ['PreparacionParte', usuarios.dis.id], ['ControlProduccion', usuarios.ope.id], ['EntregaRegalo', usuarios.des.id],
      ['NestingParte', usuarios.dis.id], ['SolicitudCambio', usuarios.rec.id],
    ] as Array<[string, string]>) {
      const filas = await consultar(`entidad = '${entidad}'`);
      verdadero(filas.length > 0, `sin registros de ${entidad}`);
      verdadero(filas.some((f) => f.autorUsuarioId === actor), `ningún registro de ${entidad} atribuido al actor esperado`);
      verdadero(filas.every((f) => f.origen === 'USUARIO' && f.autorEnlaceId === null), `origen incoherente en ${entidad}`);
    }
    const anulaciones = await consultar(`entidad = 'Pago' AND campo IS NULL AND "valorNuevo"->>'motivoAnulacion' = 'Monto digitado por error'`);
    verdadero(anulaciones.length === 1 && anulaciones[0].autorUsuarioId === usuarios.rec.id, 'la anulación debe quedar auditada con su motivo y su autor');
    const estados = await consultar(`entidad = 'Proforma' AND campo = 'estado'`);
    verdadero(estados.some((f) => f.valorAnterior === 'BORRADOR' && f.valorNuevo === 'GENERADA'));
    verdadero(estados.some((f) => f.valorAnterior === 'GENERADA' && f.valorNuevo === 'FIRMADA'));
    verdadero(estados.some((f) => f.valorNuevo === 'REEMPLAZADA' || f.valorNuevo === 'RECHAZADA'));
    const pedidoEstados = await consultar(`entidad = 'Pedido' AND campo = 'estado'`);
    for (const destino of ['EN_DISENO', 'COLA_PRODUCCION', 'EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO']) {
      verdadero(pedidoEstados.some((f) => f.valorNuevo === destino), `falta el cambio a ${destino}`);
    }
    const aprobacion = await consultar(`entidad = 'PreparacionProduccion' AND campo = 'estado' AND "valorNuevo" = '"APROBADA"'::jsonb`);
    igual(aprobacion.length, 1);
    igual(aprobacion[0].autorUsuarioId, usuarios.rec.id);
  });
  await prueba('los registros de BK3 no contienen archivos binarios ni secretos', async () => {
    const texto = JSON.stringify((await consultar('true')).map((f) => [f.valorAnterior, f.valorNuevo]));
    verdadero(!/tokenHash|passwordHash/.test(texto));
  });
}
