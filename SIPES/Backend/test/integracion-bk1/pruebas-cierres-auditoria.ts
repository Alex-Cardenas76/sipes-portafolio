import { Flujo, PRENDAS_DEL_GRUPO, Respuesta, consultarRegistroCambio, exito, http, igual, prueba, rechazado, rechazado_sql, verdadero } from './infraestructura-flujo';
import { createHash } from 'crypto';
import { registrarPruebasReglasPedido } from './pruebas-reglas-pedido';

export async function registrarPruebasCierresAuditoria(f: Flujo) {
  const { dueno, jwt, usuarios } = f;
  const { tipo, tallaM, tela, valorDry, valorMicro, ubicacion, cliente, pedido, diseno, version, color, grupo, prenda1, prenda2, pedidoB } = f.datos;

  console.log('--- Reglas del pedido: mínimos, tela y regalo');
  await registrarPruebasReglasPedido({ prueba, exito, rechazado, igual, verdadero, token: jwt.rec, pedidoId: pedidoB.id, valorTelaId: valorDry.id });

  console.log('--- Cierres unificados en BloqueService');
  await prueba('cerrar Diseño por Recepción guarda el snapshot de BK2 con hash y cabecera del servidor', async () => {
    const r = await exito('POST', `/api/pedidos/${pedido.id}/bloques/DISENO/cerrar`, jwt.rec, { motivo: 'Diseño aprobado' });
    const v: any[] = await dueno.$queryRaw`SELECT numero, "hashContenido", "canalCierre", contenido FROM "VersionBloque" WHERE id = ${r.versionId}`;
    igual(v[0].numero, 1);
    verdadero(/^[0-9a-f]{64}$/.test(v[0].hashContenido), 'hash');
    igual(v[0].canalCierre, 'RECEPCIONISTA');
    igual(v[0].contenido.schemaVersion, '1.0');
    igual(v[0].contenido.cierre.usuarioId, usuarios.rec.id);
    igual(v[0].contenido.datos.disenos[0].configuracion[0].atributoCodigo, 'TELA');
    const { c, m, y, k } = v[0].contenido.datos.disenos[0].colores[0].cmyk;
    igual([c, m, y, k], [100, 80, 30, 20]);
    igual(v[0].contenido.datos.disenos[0].productosPermitidos[0].codigo, 'CAMISETA');
  });
  await prueba('el mockup aprobado queda congelado tras cerrar Diseño', async () => {
    await rechazado('POST', `/api/disenos/versiones/${version.id}/colores`, jwt.dis, { colorPedidoId: color.id, rol: 'DETALLE', orden: 2 }, [409]);
  });

  let enlace: any;
  let primerEnlaceId = '';
  // La respuesta pública no incluye el id interno del enlace (solo token y url); la prueba lo lee de la base.
  const emitirEnlace = async () => {
    const creado = await exito('POST', `/api/pedidos/${pedido.id}/enlace-cliente`, jwt.rec);
    const [fila]: any[] = await dueno.$queryRaw`SELECT id FROM "EnlaceClientePedido" WHERE "pedidoId" = ${pedido.id} AND "revocadoEn" IS NULL ORDER BY "creadoEn" DESC LIMIT 1`;
    return { ...creado, id: fila?.id };
  };
  await prueba('enlace del cliente: emitir, consultar la Lista y editar con el token', async () => {
    enlace = await emitirEnlace();
    primerEnlaceId = enlace.id;
    verdadero(enlace.token && enlace.token.length >= 32);
    const guardado: any[] = await dueno.$queryRaw`SELECT "tokenHash" FROM "EnlaceClientePedido" WHERE id = ${enlace.id}`;
    verdadero(guardado[0].tokenHash !== enlace.token, 'el token no se almacena en claro');
    const lista = await exito('GET', `/api/publico/lista/${enlace.token}`, null);
    verdadero(lista);
    verdadero(Array.isArray(lista.disenos) && lista.disenos.some((d: any) => d.id === diseno.id && d.tiposProductoIds.includes(tipo.id)), 'la Lista pública trae los diseños activos del pedido');
    const configTela = (lista.disenos.find((d: any) => d.id === diseno.id)?.configuracion ?? []).find((c: any) => c.atributoId === tela.id);
    verdadero(configTela && configTela.valorAtributoId === valorDry.id && configTela.atributoCodigo === 'TELA' && configTela.valorCodigo && configTela.valorEtiqueta, 'el diseño expone su configuración (tela)');
    await exito('PATCH', `/api/publico/lista/${enlace.token}/prendas/${prenda1.id}`, null, { numero: '9' });
  });
  await prueba('lecturas públicas con el token: tallas, ubicaciones, atributos y diseños del pedido', async () => {
    const base = `/api/publico/lista/${enlace.token}`;
    const tallasPublicas = await exito('GET', `${base}/catalogos/tallas`, null);
    verdadero(tallasPublicas.some((talla: any) => talla.id === tallaM.id), 'incluye las tallas del producto del pedido');
    verdadero(tallasPublicas.every((talla: any) => talla.tipoProductoId === tipo.id), 'solo trae tallas de los productos del pedido');
    igual((await exito('GET', `${base}/catalogos/tallas?tipoProductoId=${tipo.id}`, null)).length, tallasPublicas.length);
    igual((await exito('GET', `${base}/catalogos/tallas?tipoProductoId=producto-ajeno`, null)).length, 0);
    verdadero((await exito('GET', `${base}/catalogos/ubicaciones`, null)).some((u: any) => u.id === ubicacion.id && u.tiposProductoIds.includes(tipo.id)));
    verdadero((await exito('GET', `${base}/catalogos/atributos`, null)).some((a: any) => a.id === tela.id && a.valores.length >= 1));
    const disenosPublicos = await exito('GET', `${base}/disenos`, null);
    verdadero(disenosPublicos.some((d: any) => d.id === diseno.id));
    verdadero(disenosPublicos.every((d: any) => Array.isArray(d.configuracion)), 'todos los diseños traen configuracion (puede ir vacía)');
    verdadero(disenosPublicos.find((d: any) => d.id === diseno.id).configuracion.some((c: any) => c.atributoId === tela.id && c.valorAtributoId === valorDry.id));
    for (const ruta of ['catalogos/tallas', 'catalogos/ubicaciones', 'catalogos/atributos', 'disenos']) {
      await rechazado('GET', `/api/publico/lista/token-inventado/${ruta}`, null, undefined, [404, 410]);
    }
  });
  await prueba('un token no alcanza datos de otro pedido', async () => {
    const otro = await exito('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id });
    await exito('PATCH', `/api/pedidos/${otro.id}/estado`, jwt.rec, { estado: 'EN_CONFIGURACION' });
    await exito('PATCH', `/api/pedidos/${otro.id}/estado`, jwt.rec, { estado: 'EN_RECOLECCION' });
    const enlaceOtro = await exito('POST', `/api/pedidos/${otro.id}/enlace-cliente`, jwt.rec);
    await rechazado('PATCH', `/api/publico/lista/${enlaceOtro.token}/prendas/${prenda1.id}`, null, { numero: '55' }, [400, 403, 404]);
    const filas: any[] = await dueno.$queryRaw`SELECT numero FROM "Prenda" WHERE id = ${prenda1.id}`;
    igual(filas[0].numero, '9');
  });
  await prueba('token vencido y token inventado son rechazados', async () => {
    await rechazado('GET', '/api/publico/lista/token-inventado', null, undefined, [404, 410]);
    await dueno.$executeRaw`UPDATE "EnlaceClientePedido" SET "creadoEn" = now() - interval '8 days', "expiraEn" = now() - interval '1 day' WHERE id = ${enlace.id}`;
    await rechazado('GET', `/api/publico/lista/${enlace.token}`, null, undefined, [403, 404, 410]);
    await dueno.$executeRaw`UPDATE "EnlaceClientePedido" SET "creadoEn" = now(), "expiraEn" = now() + interval '7 days' WHERE id = ${enlace.id}`;
  });
  await prueba('un token revocado es rechazado y renovar crea otro', async () => {
    await exito('PATCH', `/api/pedidos/${pedido.id}/enlace-cliente/revocar`, jwt.rec);
    await rechazado('GET', `/api/publico/lista/${enlace.token}`, null, undefined, [403, 404, 410]);
    enlace = await emitirEnlace();
    await exito('GET', `/api/publico/lista/${enlace.token}`, null);
  });

  await prueba('enlace público: el cliente crea, edita y elimina participantes, prendas, excepciones y personalizaciones', async () => {
    const t = enlace.token;
    const persona = await exito('POST', `/api/publico/lista/${t}/grupos/${grupo.id}/participantes`, null, { nombrePersona: 'Cliente temporal' });
    await exito('PATCH', `/api/publico/lista/${t}/participantes/${persona.id}`, null, { nombrePersona: 'Cliente temporal editado' });
    const prenda = await exito('POST', `/api/publico/lista/${t}/prendas`, null, { grupoId: grupo.id, participanteId: persona.id, tallaId: tallaM.id, numero: '77', nombreEnPrenda: 'CLI', disenoId: diseno.id });
    const excepcion = await exito('POST', `/api/publico/lista/${t}/excepciones`, null, { prendaId: prenda.id, atributoId: tela.id, valorAtributoId: valorMicro.id, motivo: 'Pedido del cliente' });
    await exito('PATCH', `/api/publico/lista/${t}/excepciones/${excepcion.id}`, null, { motivo: 'Pedido del cliente editado' });
    await exito('DELETE', `/api/publico/lista/${t}/excepciones/${excepcion.id}`, null);
    const personalizacion = await exito('POST', `/api/publico/lista/${t}/personalizaciones`, null, { prendaId: prenda.id, ubicacionId: ubicacion.id, contenido: 'CLI' });
    await exito('PATCH', `/api/publico/lista/${t}/personalizaciones/${personalizacion.id}`, null, { contenido: 'CLI 2' });
    await exito('DELETE', `/api/publico/lista/${t}/personalizaciones/${personalizacion.id}`, null);
    await exito('DELETE', `/api/publico/lista/${t}/prendas/${prenda.id}`, null);
    await exito('DELETE', `/api/publico/lista/${t}/participantes/${persona.id}`, null);
    verdadero((await exito('GET', `/api/publico/lista/${t}/disenos/versiones/${version.id}/imagen`, null)).url);
  });

  await prueba('confirmar desde el enlace cierra Lista con canal CLIENTE_ENLACE y revoca el enlace', async () => {
    await exito('POST', `/api/publico/lista/${enlace.token}/confirmar`, null);
    const v: any[] = await dueno.$queryRaw`SELECT vb."canalCierre", vb."cerradoPorUsuarioId", vb."cerradoPorEnlaceId", vb.contenido, vb.numero FROM "VersionBloque" vb JOIN "BloquePedido" b ON b.id = vb."bloqueId" WHERE b."pedidoId" = ${pedido.id} AND b.tipo = 'LISTA' ORDER BY vb.numero DESC LIMIT 1`;
    igual(v[0].canalCierre, 'CLIENTE_ENLACE');
    igual(v[0].cerradoPorUsuarioId, null);
    igual(v[0].cerradoPorEnlaceId, enlace.id);
    igual(v[0].contenido.cierre.enlaceId, enlace.id);
    igual(v[0].contenido.datos.grupos[0].cantidadReal, PRENDAS_DEL_GRUPO);
    const prendasSnapshot = v[0].contenido.datos.grupos[0].participantes.flatMap((participante: any) => participante.prendas);
    igual(prendasSnapshot.find((prenda: any) => prenda.id === prenda1.id).observaciones, 'Ancho 76 cm');
    const revocado: any[] = await dueno.$queryRaw`SELECT "revocadoEn" FROM "EnlaceClientePedido" WHERE id = ${enlace.id}`;
    verdadero(revocado[0].revocadoEn, 'el enlace debe quedar revocado al cerrar Lista');
    await rechazado('GET', `/api/publico/lista/${enlace.token}`, null, undefined, [403, 404, 410]);
  });

  console.log('--- Escrituras posteriores al cierre');
  await prueba('escribir en una Lista cerrada se rechaza con 4xx y no con 500', async () => {
    const r = await http('PATCH', `/api/prendas/${prenda1.id}`, jwt.rec, { numero: '99' });
    console.log(`      respuesta: ${r.estado} ${JSON.stringify(r.cuerpo).slice(0, 200)}`);
    verdadero(r.estado >= 400 && r.estado < 500, `estado ${r.estado}`);
    const filas: any[] = await dueno.$queryRaw`SELECT numero FROM "Prenda" WHERE id = ${prenda1.id}`;
    igual(filas[0].numero, '9');
  });
  await prueba('crear participante o personalización en Lista cerrada se rechaza con 4xx', async () => {
    const a = await http('POST', `/api/grupos/${grupo.id}/participantes`, jwt.rec, { nombrePersona: 'Tarde' });
    const b = await http('POST', '/api/personalizaciones', jwt.rec, { prendaId: prenda2.id, ubicacionId: ubicacion.id, contenido: 'X' });
    console.log(`      participante: ${a.estado} | personalización: ${b.estado}`);
    verdadero(a.estado >= 400 && a.estado < 500, `participante ${a.estado}`);
    verdadero(b.estado >= 400 && b.estado < 500, `personalización ${b.estado}`);
  });
  await prueba('un rol sin permiso no escribe la Lista', async () => {
    await rechazado('PATCH', `/api/prendas/${prenda1.id}`, jwt.ope, { numero: '77' }, [403]);
  });

  console.log('--- Reapertura y cierre por Recepción');
  await prueba('EN_REVISION con Diseño y Lista cerrados; reabrir Lista retrocede a EN_RECOLECCION', async () => {
    const r = await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_REVISION' });
    igual(r.estado, 'EN_REVISION');
    await exito('POST', `/api/pedidos/${pedido.id}/bloques/LISTA/reabrir`, jwt.rec, { motivoReapertura: 'El cliente corrige un número' });
    const p = await exito('GET', `/api/pedidos/${pedido.id}`, jwt.rec);
    igual(p.estado, 'EN_RECOLECCION');
  });
  await prueba('tras reabrir, la Lista vuelve a admitir cambios', async () => {
    await exito('PATCH', `/api/prendas/${prenda1.id}`, jwt.rec, { numero: '8' });
  });
  await prueba('cerrar Lista por Recepción crea la versión 2 con canal RECEPCIONISTA y otro hash', async () => {
    const r = await exito('POST', `/api/pedidos/${pedido.id}/bloques/LISTA/cerrar`, jwt.rec, { motivo: 'Corrección confirmada' });
    const v: any[] = await dueno.$queryRaw`SELECT vb.numero, vb."hashContenido", vb."canalCierre", vb.contenido::text AS "contenidoCanonico" FROM "VersionBloque" vb JOIN "BloquePedido" b ON b.id = vb."bloqueId" WHERE b."pedidoId" = ${pedido.id} AND b.tipo = 'LISTA' ORDER BY vb.numero`;
    igual(v.map((x) => x.numero), [1, 2]);
    igual(v[1].canalCierre, 'RECEPCIONISTA');
    verdadero(v[0].hashContenido !== v[1].hashContenido, 'los hashes deben diferir');
    for (const version of v) {
      const recalculado = createHash('sha256').update(version.contenidoCanonico, 'utf8').digest('hex');
      igual(version.hashContenido, recalculado, `hash canónico de la versión ${version.numero}`);
    }
    verdadero(r.versionId);
  });
  await prueba('comparar versiones muestra el número corregido', async () => {
    const d = await exito('GET', `/api/pedidos/${pedido.id}/bloques/LISTA/comparar?desde=1&hasta=2`, jwt.rec);
    verdadero(d.modificados.some((m: any) => m.ruta.endsWith('numero') && m.antes === '9' && m.despues === '8'), JSON.stringify(d.modificados));
  });

  console.log('--- Concurrencia');
  await prueba('escrituras simultáneas con un cierre: nada posterior al snapshot queda fuera de él', async () => {
    await exito('POST', `/api/pedidos/${pedido.id}/bloques/LISTA/reabrir`, jwt.rec, { motivoReapertura: 'Prueba de concurrencia' });
    const antesRegistros: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE "pedidoId" = ${pedido.id} AND entidad = 'Prenda' AND campo = 'numero'`;
    const escrituras = Array.from({ length: 24 }, (_, i) =>
      http('PATCH', `/api/prendas/${i % 2 === 0 ? prenda1.id : prenda2.id}`, jwt.rec, { numero: String(100 + i) }),
    );
    const cierre = new Promise<Respuesta>((resolver) => setTimeout(() => resolver(http('POST', `/api/pedidos/${pedido.id}/bloques/LISTA/cerrar`, jwt.rec, {})), 15));
    const resultados = await Promise.all([...escrituras, cierre]);
    const cierreResultado = resultados[resultados.length - 1];
    console.log(`      cierre: ${cierreResultado.estado}; escrituras aceptadas: ${resultados.slice(0, -1).filter((r) => r.estado < 300).length}/24; rechazadas 4xx: ${resultados.slice(0, -1).filter((r) => r.estado >= 400 && r.estado < 500).length}; 5xx: ${resultados.slice(0, -1).filter((r) => r.estado >= 500).length}`);
    verdadero(resultados.every((r) => r.estado < 500), 'ninguna respuesta debe ser 5xx');
    if (cierreResultado.estado >= 300) throw new Error(`el cierre falló: ${JSON.stringify(cierreResultado.cuerpo)}`);
    const ultima: any[] = await dueno.$queryRaw`SELECT vb.contenido FROM "VersionBloque" vb JOIN "BloquePedido" b ON b.id = vb."bloqueId" WHERE b."pedidoId" = ${pedido.id} AND b.tipo = 'LISTA' ORDER BY vb.numero DESC LIMIT 1`;
    const enSnapshot = new Map<string, string>();
    for (const participante of ultima[0].contenido.datos.grupos[0].participantes) {
      for (const prenda of participante.prendas) enSnapshot.set(prenda.id, prenda.numero);
    }
    const vivas: any[] = await dueno.$queryRaw`SELECT id, numero FROM "Prenda" WHERE "grupoId" = ${grupo.id}`;
    for (const fila of vivas) igual(enSnapshot.get(fila.id), fila.numero, `prenda ${fila.id}`);
    const despuesRegistros: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE "pedidoId" = ${pedido.id} AND entidad = 'Prenda' AND campo = 'numero'`;
    const aceptadas = resultados.slice(0, -1).filter((r) => r.estado < 300).length;
    igual(despuesRegistros[0].n - antesRegistros[0].n, aceptadas, 'una escritura aceptada deja exactamente un registro y una rechazada ninguno');
  });

  console.log('--- Auditoría (RegistroCambio)');
  const consultar = (condicion: string, ...valores: unknown[]) => consultarRegistroCambio(dueno, pedido.id, condicion, ...valores);

  await prueba('la creación y los cambios de estado del pedido quedan a nombre del usuario autenticado', async () => {
    const creacion = await consultar(`entidad = 'Pedido' AND campo IS NULL`);
    igual(creacion.length, 1);
    igual(creacion[0].autorUsuarioId, usuarios.rec.id);
    igual(creacion[0].origen, 'USUARIO');
    const estados = await consultar(`entidad = 'Pedido' AND campo = 'estado'`);
    verdadero(estados.some((e) => e.valorAnterior === 'BORRADOR' && e.valorNuevo === 'EN_CONFIGURACION' && e.autorUsuarioId === usuarios.rec.id));
    verdadero(estados.some((e) => e.valorAnterior === 'EN_REVISION' && e.valorNuevo === 'EN_RECOLECCION'), 'el retroceso por reapertura queda registrado');
  });
  await prueba('Lista y Diseño registran altas con el usuario que las hizo', async () => {
    for (const entidad of ['Grupo', 'Participante', 'Prenda', 'ExcepcionPrenda', 'Personalizacion', 'Diseno', 'DisenoVersion', 'ColorPedido', 'DisenoVersionColor', 'DocumentoFuentePedido', 'EnlaceClientePedido']) {
      const filas = await consultar(`entidad = '${entidad}' AND campo IS NULL`);
      verdadero(filas.length > 0, `sin alta registrada de ${entidad}`);
      verdadero(filas.every((f) => f.origen === 'USUARIO' ? f.autorUsuarioId !== null : f.autorEnlaceId !== null), `actor incoherente en ${entidad}`);
    }
  });
  await prueba('la aprobación visual registra el estado anterior y el nuevo con quien la comunicó', async () => {
    const filas = await consultar(`entidad = 'DisenoVersion' AND campo = 'estado' AND "valorNuevo" = '"APROBADO"'::jsonb`);
    igual(filas.length, 1);
    igual(filas[0].valorAnterior, 'PROPUESTO');
    igual(filas[0].autorUsuarioId, usuarios.rec.id);
  });
  await prueba('la edición hecha con el token queda como CLIENTE_ENLACE y no como un usuario', async () => {
    const filas = await consultar(`entidad = 'Prenda' AND campo = 'numero' AND "valorAnterior" = '"10"'::jsonb AND "valorNuevo" = '"9"'::jsonb`);
    igual(filas.length, 1);
    igual(filas[0].origen, 'CLIENTE_ENLACE');
    igual(filas[0].autorUsuarioId, null);
    igual(filas[0].autorEnlaceId, primerEnlaceId);
  });
  await prueba('cerrar y reabrir bloques deja el estado anterior, el nuevo, el actor y el motivo', async () => {
    const cierres = await consultar(`entidad = 'BloquePedido' AND campo = 'estado' AND "valorNuevo" = '"CERRADO"'::jsonb`);
    verdadero(cierres.some((c) => c.origen === 'USUARIO' && c.autorUsuarioId === usuarios.rec.id && c.motivo === 'Diseño aprobado'), 'cierre de Diseño');
    verdadero(cierres.some((c) => c.origen === 'CLIENTE_ENLACE' && c.autorUsuarioId === null && c.autorEnlaceId !== null), 'cierre de Lista por el enlace');
    const aperturas = await consultar(`entidad = 'BloquePedido' AND campo = 'estado' AND "valorNuevo" = '"ABIERTO"'::jsonb`);
    verdadero(aperturas.length >= 1 && aperturas.every((a) => a.valorAnterior === 'CERRADO' && a.motivo && a.autorUsuarioId === usuarios.rec.id));
  });
  await prueba('una escritura rechazada tras el cierre no deja registro', async () => {
    const filas = await consultar(`entidad = 'Prenda' AND campo = 'numero' AND "valorNuevo" = '"99"'::jsonb`);
    igual(filas.length, 0);
    const tardes = await consultar(`entidad = 'Participante' AND "valorNuevo"->>'nombrePersona' = 'Tarde'`);
    igual(tardes.length, 0);
  });
  await prueba('ningún registro contiene secretos ni campos internos', async () => {
    const todos = await consultar('true');
    const texto = JSON.stringify(todos.map((f) => [f.valorAnterior, f.valorNuevo]));
    verdadero(!/tokenHash|passwordHash|actualizadoEn/.test(texto), 'se filtró un campo interno');
    verdadero(!texto.includes(enlace.token), 'el token del enlace no debe aparecer');
  });
  await prueba('el historial es append-only incluso para el propietario', async () => {
    await rechazado_sql(() => dueno.$executeRawUnsafe(`UPDATE "RegistroCambio" SET motivo = 'x'`), /append-only|histórico/i);
    await rechazado_sql(() => dueno.$executeRawUnsafe(`DELETE FROM "RegistroCambio"`), /append-only|histórico/i);
  });
}
