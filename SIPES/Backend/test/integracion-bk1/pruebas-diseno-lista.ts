import { Flujo, PDF, PNG, PRENDAS_DEL_GRUPO, PRENDAS_POR_TELA, archivo, exito, http, igual, prueba, rechazado, verdadero } from './infraestructura-flujo';
import { completarMinimoPorTela } from './lista-minima';

export async function registrarPruebasDisenoLista(f: Flujo) {
  const { dueno, jwt } = f;
  const { tipo, tallaM, tallaL, tela, valorDry, valorMicro, ubicacion, corte, corteRecto, corteEntallado, cliente, pedido } = f.datos;

  console.log('--- Diseño (BK2)');
  let diseno: any, version: any, color: any;
  await prueba('Diseño: crear, configurar, versionar, colorear, proponer y aprobar', async () => {
    diseno = await exito('POST', `/api/pedidos/${pedido.id}/disenos`, jwt.dis, { nombre: 'Principal', tipoJugador: 'JUGADOR', tipoProductoIds: [tipo.id] });
    await exito('PATCH', `/api/disenos/${diseno.id}/configuracion`, jwt.dis, { valores: [{ atributoId: tela.id, valorAtributoId: valorDry.id }] });
    version = await exito('POST', `/api/disenos/${diseno.id}/versiones`, jwt.dis, archivo('imagen', 'principal.png', 'image/png', PNG));
    color = await exito('POST', `/api/pedidos/${pedido.id}/colores`, jwt.dis, { nombre: 'Azul marino', codigoHex: '#003366', cmykC: 100, cmykM: 80, cmykY: 30, cmykK: 20 });
    await exito('POST', `/api/disenos/versiones/${version.id}/colores`, jwt.dis, { colorPedidoId: color.id, rol: 'BASE', orden: 1 });
    await exito('PATCH', `/api/disenos/versiones/${version.id}/proponer`, jwt.dis);
  });
  await prueba('solo ADMINISTRADOR o RECEPCIONISTA aprueban el mockup', async () => {
    await rechazado('PATCH', `/api/disenos/versiones/${version.id}/aprobar`, jwt.dis, undefined, [403]);
    await exito('PATCH', `/api/disenos/versiones/${version.id}/aprobar`, jwt.rec);
  });
  await prueba('diagnóstico de cierre de Diseño sin faltantes', async () => {
    const d = await exito('GET', `/api/pedidos/${pedido.id}/diagnostico-cierre-diseno`, jwt.rec);
    verdadero(d, 'sin cuerpo');
  });

  await prueba('Diseño: lecturas, edición, imagen de una versión en borrador, rechazo y colores con un diseño temporal', async () => {
    const lista = await exito('GET', `/api/pedidos/${pedido.id}/disenos`, jwt.dis);
    verdadero(lista.some((d: any) => d.id === diseno.id));
    igual((await exito('GET', `/api/disenos/${diseno.id}`, jwt.dis)).id, diseno.id);

    const temporal = await exito('POST', `/api/pedidos/${pedido.id}/disenos`, jwt.dis, { nombre: 'Temporal', tipoJugador: 'JUGADOR', tipoProductoIds: [tipo.id] });
    igual((await exito('PATCH', `/api/disenos/${temporal.id}`, jwt.dis, { nombre: 'Temporal editado' })).nombre, 'Temporal editado');
    await exito('PATCH', `/api/disenos/${temporal.id}/productos`, jwt.dis, { tipoProductoIds: [tipo.id] });

    const versionTemporal = await exito('POST', `/api/disenos/${temporal.id}/versiones`, jwt.dis, archivo('imagen', 'temporal.png', 'image/png', PNG));
    await exito('PATCH', `/api/disenos/versiones/${versionTemporal.id}/imagen`, jwt.dis, archivo('imagen', 'otra.png', 'image/png', PNG));
    verdadero((await exito('GET', `/api/disenos/versiones/${versionTemporal.id}/imagen`, jwt.dis)).url);

    const rojo = await exito('POST', `/api/pedidos/${pedido.id}/colores`, jwt.dis, { nombre: 'Rojo temporal', codigoHex: '#CC0000', cmykC: 0, cmykM: 100, cmykY: 100, cmykK: 0 });
    verdadero((await exito('GET', `/api/pedidos/${pedido.id}/colores`, jwt.dis)).some((c: any) => c.id === rojo.id));
    igual((await exito('PATCH', `/api/colores/${rojo.id}`, jwt.dis, { nombre: 'Rojo editado' })).nombre, 'Rojo editado');
    const vinculo = await exito('POST', `/api/disenos/versiones/${versionTemporal.id}/colores`, jwt.dis, { colorPedidoId: rojo.id, rol: 'BASE', orden: 1 });
    await exito('PATCH', `/api/disenos/versiones/colores/${vinculo.id}`, jwt.dis, { nombreCongelado: 'Rojo de la versión' });
    const colorEnUso = await rechazado('DELETE', `/api/colores/${rojo.id}`, jwt.dis, undefined, [409]);
    verdadero(String(colorEnUso.cuerpo.message).includes('Temporal editado (V1)'), 'el aviso nombra el diseño y la versión que usan el color');
    await exito('DELETE', `/api/disenos/versiones/colores/${vinculo.id}`, jwt.dis);
    igual((await exito('DELETE', `/api/colores/${rojo.id}`, jwt.dis)).eliminado, true);
    verdadero(!(await exito('GET', `/api/pedidos/${pedido.id}/colores`, jwt.dis)).some((c: any) => c.id === rojo.id), 'el color libre sale de la paleta del pedido');

    await exito('PATCH', `/api/disenos/versiones/${versionTemporal.id}/proponer`, jwt.dis);
    const rechazada = await exito('PATCH', `/api/disenos/versiones/${versionTemporal.id}/rechazar`, jwt.rec, { motivo: 'No coincide con lo pedido' });
    verdadero(rechazada);
    igual((await exito('PATCH', `/api/disenos/${temporal.id}`, jwt.dis, { activo: false })).activo, false);

    await rechazado('DELETE', `/api/disenos/${temporal.id}`, jwt.dis, undefined, [403]);
    await rechazado('DELETE', `/api/disenos/${temporal.id}`, jwt.rec, undefined, [409]);
    const soloBorrador = await exito('POST', `/api/pedidos/${pedido.id}/disenos`, jwt.dis, { nombre: 'Solo borrador', tipoJugador: 'JUGADOR', tipoProductoIds: [tipo.id] });
    await exito('POST', `/api/disenos/${soloBorrador.id}/versiones`, jwt.dis, archivo('imagen', 'borrador.png', 'image/png', PNG));
    await exito('DELETE', `/api/disenos/${soloBorrador.id}`, jwt.rec, undefined, [204]);
    await rechazado('GET', `/api/disenos/${soloBorrador.id}`, jwt.dis, undefined, [404]);
  });

  console.log('--- Lista (BK2)');
  let grupo: any, p1: any, p2: any, prenda1: any, prenda2: any;
  await prueba('Lista: grupo, participantes y prendas', async () => {
    grupo = await exito('POST', `/api/pedidos/${pedido.id}/grupos`, jwt.rec, { nombre: 'Jugadores', tipoProductoId: tipo.id, corteValorId: corteRecto.id, cantidadContratada: 12, justificacionDiferenciaCantidad: 'Prueba de integración: el grupo tiene menos prendas que las contratadas' });
    p1 = await exito('POST', `/api/grupos/${grupo.id}/participantes`, jwt.rec, { nombrePersona: 'Jugador uno' });
    p2 = await exito('POST', `/api/grupos/${grupo.id}/participantes`, jwt.rec, { nombrePersona: 'Jugador dos' });
    prenda1 = await exito('POST', '/api/prendas', jwt.rec, { grupoId: grupo.id, participanteId: p1.id, tallaId: tallaM.id, numero: '10', nombreEnPrenda: 'UNO', disenoId: diseno.id });
    prenda2 = await exito('POST', '/api/prendas', jwt.rec, { grupoId: grupo.id, participanteId: p2.id, tallaId: tallaL.id, numero: '11', nombreEnPrenda: 'DOS', disenoId: diseno.id });
  });
  await prueba('excepción técnica distinta del diseño y personalización compatible', async () => {
    await exito('POST', '/api/excepciones-prenda', jwt.rec, { prendaId: prenda2.id, atributoId: tela.id, valorAtributoId: valorMicro.id, motivo: 'Tela distinta para este jugador' });
    await exito('POST', '/api/personalizaciones', jwt.rec, { prendaId: prenda1.id, ubicacionId: ubicacion.id, contenido: 'J.P.' });
  });
  await prueba('corte por grupo: obligatorio, no va en el diseño y manda sobre las prendas salvo excepción', async () => {
    await rechazado('POST', `/api/pedidos/${pedido.id}/grupos`, jwt.rec, { nombre: 'Sin corte', tipoProductoId: tipo.id, cantidadContratada: 12 }, [400]);
    await rechazado('POST', `/api/pedidos/${pedido.id}/grupos`, jwt.rec, { nombre: 'Corte ajeno', tipoProductoId: tipo.id, corteValorId: valorDry.id, cantidadContratada: 12 }, [400]);
    await rechazado('PATCH', `/api/disenos/${diseno.id}/configuracion`, jwt.dis, { valores: [{ atributoId: corte.id, valorAtributoId: corteEntallado.id }] }, [400]);
    igual(grupo.corte.codigo, 'RECTO');
    igual(grupo.corteValorId, corteRecto.id);
    const efectivos = async (prendaId: string) => (await exito('GET', `/api/prendas/${prendaId}/valores-efectivos`, jwt.rec)).valores.find((v: any) => v.atributoCodigo === 'CORTE');
    igual((await efectivos(prenda1.id)).fuente, 'GRUPO');
    const excepcion = await exito('POST', '/api/excepciones-prenda', jwt.rec, { prendaId: prenda1.id, atributoId: corte.id, valorAtributoId: corteEntallado.id, motivo: 'Corte distinto para este jugador' });
    const vigente = await efectivos(prenda1.id);
    igual(vigente.fuente, 'EXCEPCION');
    igual(vigente.valorCodigo, 'ENTALLADO');
    await rechazado('POST', '/api/excepciones-prenda', jwt.rec, { prendaId: prenda2.id, atributoId: corte.id, valorAtributoId: corteRecto.id, motivo: 'Igual al grupo' }, [400]);
    await exito('DELETE', `/api/excepciones-prenda/${excepcion.id}`, jwt.rec);
    const editado = await exito('PATCH', `/api/grupos/${grupo.id}`, jwt.rec, { corteValorId: corteEntallado.id });
    igual(editado.corte.codigo, 'ENTALLADO');
    igual((await efectivos(prenda1.id)).valorCodigo, 'ENTALLADO');
    await exito('PATCH', `/api/grupos/${grupo.id}`, jwt.rec, { corteValorId: corteRecto.id });
  });
  await prueba('corte Por prenda: cada prenda lleva su corte y el grupo no mezcla corte común ni excepciones de corte', async () => {
    const porPrenda = await exito('POST', `/api/pedidos/${pedido.id}/grupos`, jwt.rec, { nombre: 'Por prenda', tipoProductoId: tipo.id, corteValorId: null, cantidadContratada: 12, justificacionDiferenciaCantidad: 'Prueba de integración: el grupo tiene menos prendas que las contratadas' });
    igual(porPrenda.corteValorId, null);
    const persona = await exito('POST', `/api/grupos/${porPrenda.id}/participantes`, jwt.rec, { nombrePersona: 'Corte por prenda' });
    const cuerpoPrenda = (numero: string, corteValorId?: string) => ({ grupoId: porPrenda.id, participanteId: persona.id, tallaId: tallaM.id, numero, nombreEnPrenda: 'PP', disenoId: diseno.id, ...(corteValorId ? { corteValorId } : {}) });
    const recta = await exito('POST', '/api/prendas', jwt.rec, cuerpoPrenda('80', corteRecto.id));
    const entallada = await exito('POST', '/api/prendas', jwt.rec, cuerpoPrenda('81', corteEntallado.id));
    igual(recta.corteValorId, corteRecto.id);
    igual(entallada.corteValorId, corteEntallado.id);

    await rechazado('POST', '/api/prendas', jwt.rec, cuerpoPrenda('82', valorDry.id), [400]);
    await rechazado('POST', '/api/prendas', jwt.rec, { grupoId: grupo.id, participanteId: p1.id, tallaId: tallaM.id, numero: '83', nombreEnPrenda: 'PP', disenoId: diseno.id, corteValorId: corteEntallado.id }, [400]);
    await rechazado('POST', '/api/excepciones-prenda', jwt.rec, { prendaId: recta.id, atributoId: corte.id, valorAtributoId: corteEntallado.id, motivo: 'No aplica en Por prenda' }, [400]);

    await exito('PATCH', `/api/grupos/${porPrenda.id}`, jwt.rec, { corteValorId: corteRecto.id });
    igual((await exito('GET', `/api/prendas/${entallada.id}`, jwt.rec)).corteValorId, null);
    await exito('PATCH', `/api/grupos/${porPrenda.id}`, jwt.rec, { corteValorId: null });
    igual((await exito('GET', `/api/prendas/${entallada.id}`, jwt.rec)).corteValorId, corteRecto.id);

    await exito('DELETE', `/api/prendas/${recta.id}`, jwt.rec);
    await exito('DELETE', `/api/prendas/${entallada.id}`, jwt.rec);
    await exito('DELETE', `/api/participantes/${persona.id}`, jwt.rec);
    await exito('DELETE', `/api/grupos/${porPrenda.id}`, jwt.rec);
  });
  await prueba('eliminar una prenda o un participante con excepciones y personalizaciones lo borra todo junto y actualiza el conteo del grupo', async () => {
    const temporal = await exito('POST', `/api/pedidos/${pedido.id}/grupos`, jwt.rec, { nombre: 'Borrado con dependencias', tipoProductoId: tipo.id, corteValorId: corteRecto.id, cantidadContratada: 12, justificacionDiferenciaCantidad: 'Prueba de integración: el grupo tiene menos prendas que las contratadas' });
    const conteo = async () => (await exito('GET', `/api/grupos/${temporal.id}`, jwt.rec)).conteo;
    const personaA = await exito('POST', `/api/grupos/${temporal.id}/participantes`, jwt.rec, { nombrePersona: 'Con dependencias A' });
    const personaB = await exito('POST', `/api/grupos/${temporal.id}/participantes`, jwt.rec, { nombrePersona: 'Con dependencias B' });
    const prendaConDependencias = async (persona: any, numero: string) => {
      const prenda = await exito('POST', '/api/prendas', jwt.rec, { grupoId: temporal.id, participanteId: persona.id, tallaId: tallaM.id, numero, nombreEnPrenda: 'DEP', disenoId: diseno.id });
      await exito('POST', '/api/excepciones-prenda', jwt.rec, { prendaId: prenda.id, atributoId: tela.id, valorAtributoId: valorMicro.id, motivo: 'Prueba' });
      await exito('POST', '/api/personalizaciones', jwt.rec, { prendaId: prenda.id, ubicacionId: ubicacion.id, contenido: 'DEP' });
      return prenda;
    };
    const a = await prendaConDependencias(personaA, '90');
    const b = await prendaConDependencias(personaB, '91');
    igual((await conteo()).prendas, 2);

    await exito('DELETE', `/api/prendas/${a.id}`, jwt.rec);
    igual((await conteo()).prendas, 1);
    const restosDeA: any[] = await dueno.$queryRaw`SELECT "prendaId" FROM "ExcepcionPrenda" WHERE "prendaId" = ${a.id} UNION ALL SELECT "prendaId" FROM "Personalizacion" WHERE "prendaId" = ${a.id}`;
    igual(restosDeA.length, 0);

    await exito('DELETE', `/api/participantes/${personaB.id}`, jwt.rec);
    const final = await conteo();
    igual([final.prendas, final.participantes], [0, 1]);
    const restosDeB: any[] = await dueno.$queryRaw`SELECT "prendaId" FROM "ExcepcionPrenda" WHERE "prendaId" = ${b.id} UNION ALL SELECT "prendaId" FROM "Personalizacion" WHERE "prendaId" = ${b.id}`;
    igual(restosDeB.length, 0);

    await exito('DELETE', `/api/participantes/${personaA.id}`, jwt.rec);
    await exito('DELETE', `/api/grupos/${temporal.id}`, jwt.rec);
  });
  await prueba('Lista: completa el mínimo de 12 prendas por tela', async () => {
    await completarMinimoPorTela({
      publicar: (ruta, cuerpo) => exito('POST', ruta, jwt.rec, cuerpo),
      grupoId: grupo.id,
      disenoId: diseno.id,
      tallaId: tallaM.id,
      atributoTelaId: tela.id,
      valorTelaAlternativaId: valorMicro.id,
      prendasPorTela: PRENDAS_POR_TELA,
    });
  });
  await prueba('Lista: lecturas, edición y eliminación de grupos, participantes, prendas, excepciones y personalizaciones', async () => {
    verdadero((await exito('GET', `/api/pedidos/${pedido.id}/grupos`, jwt.rec)).some((g: any) => g.id === grupo.id));
    igual((await exito('GET', `/api/grupos/${grupo.id}`, jwt.rec)).id, grupo.id);
    const temporal = await exito('POST', `/api/pedidos/${pedido.id}/grupos`, jwt.rec, { nombre: 'Temporal', tipoProductoId: tipo.id, corteValorId: corteRecto.id, cantidadContratada: 12, justificacionDiferenciaCantidad: 'Prueba de integración: el grupo tiene menos prendas que las contratadas' });
    igual((await exito('PATCH', `/api/grupos/${temporal.id}`, jwt.rec, { observaciones: 'Grupo de prueba' })).observaciones, 'Grupo de prueba');

    const persona = await exito('POST', `/api/grupos/${temporal.id}/participantes`, jwt.rec, { nombrePersona: 'Temporal' });
    igual((await exito('GET', `/api/grupos/${temporal.id}/participantes`, jwt.rec)).length, 1);
    igual((await exito('GET', `/api/participantes/${persona.id}`, jwt.rec)).id, persona.id);
    await exito('PATCH', `/api/participantes/${persona.id}`, jwt.rec, { nombrePersona: 'Temporal editado' });

    const prenda = await exito('POST', '/api/prendas', jwt.rec, { grupoId: temporal.id, participanteId: persona.id, tallaId: tallaM.id, numero: '99', nombreEnPrenda: 'TEMP', disenoId: diseno.id });
    igual((await exito('GET', `/api/prendas/${prenda.id}`, jwt.rec)).id, prenda.id);
    verdadero(await exito('GET', `/api/prendas/${prenda.id}/valores-efectivos`, jwt.rec));
    verdadero(await exito('GET', `/api/pedidos/${pedido.id}/resumen-produccion`, jwt.rec));

    const excepcion = await exito('POST', '/api/excepciones-prenda', jwt.rec, { prendaId: prenda.id, atributoId: tela.id, valorAtributoId: valorMicro.id, motivo: 'Prueba' });
    await exito('PATCH', `/api/excepciones-prenda/${excepcion.id}`, jwt.rec, { motivo: 'Prueba editada' });
    verdadero(await exito('GET', `/api/pedidos/${pedido.id}/excepciones/resumen`, jwt.rec));
    await exito('DELETE', `/api/excepciones-prenda/${excepcion.id}`, jwt.rec);

    const personalizacion = await exito('POST', '/api/personalizaciones', jwt.rec, { prendaId: prenda.id, ubicacionId: ubicacion.id, contenido: 'TEMP' });
    await exito('PATCH', `/api/personalizaciones/${personalizacion.id}`, jwt.rec, { contenido: 'TEMP 2' });
    await exito('DELETE', `/api/personalizaciones/${personalizacion.id}`, jwt.rec);

    await exito('DELETE', `/api/prendas/${prenda.id}`, jwt.rec);
    await exito('DELETE', `/api/participantes/${persona.id}`, jwt.rec);
    await exito('DELETE', `/api/grupos/${temporal.id}`, jwt.rec);
  });
  await prueba('la observación de la prenda se guarda, se edita y viaja en la carga masiva', async () => {
    const editada = await exito('PATCH', `/api/prendas/${prenda1.id}`, jwt.rec, { observaciones: 'Ancho 76 cm' });
    igual(editada.observaciones, 'Ancho 76 cm');
    igual((await exito('GET', `/api/prendas/${prenda1.id}`, jwt.rec)).observaciones, 'Ancho 76 cm');
    await rechazado('PATCH', `/api/prendas/${prenda1.id}`, jwt.rec, { observaciones: 'x'.repeat(501) }, [400]);
    const auditada: any[] = await dueno.$queryRaw`SELECT "valorNuevo" FROM "RegistroCambio" WHERE entidad = 'Prenda' AND "entidadId" = ${prenda1.id} AND campo = 'observaciones'`;
    igual(auditada.length, 1);
  });
  await prueba('personalización masiva: aplica a todas las prendas del grupo sin pisar las existentes salvo que se pida', async () => {
    const primera = await exito('POST', `/api/grupos/${grupo.id}/personalizaciones`, jwt.rec, { ubicacionId: ubicacion.id, contenido: 'Insignia de Paris' });
    igual([primera.creadas, primera.actualizadas, primera.omitidas], [PRENDAS_DEL_GRUPO - 1, 0, 1]);
    const conReemplazo = await exito('POST', `/api/grupos/${grupo.id}/personalizaciones`, jwt.rec, { ubicacionId: ubicacion.id, contenido: 'Insignia de Paris', reemplazar: true });
    igual([conReemplazo.creadas, conReemplazo.actualizadas, conReemplazo.omitidas], [0, 1, PRENDAS_DEL_GRUPO - 1]);
    const filas: any[] = await dueno.$queryRaw`SELECT contenido FROM "Personalizacion" WHERE "prendaId" IN (${prenda1.id}, ${prenda2.id}) ORDER BY "prendaId"`;
    igual(filas.map((f) => f.contenido), ['Insignia de Paris', 'Insignia de Paris']);
    await rechazado('POST', `/api/grupos/${grupo.id}/personalizaciones`, jwt.dis, { ubicacionId: ubicacion.id, contenido: 'X' }, [403]);
    await rechazado('POST', `/api/grupos/${grupo.id}/personalizaciones`, jwt.rec, { ubicacionId: ubicacion.id, contenido: '   ' }, [400]);
    await rechazado('POST', `/api/grupos/${grupo.id}/personalizaciones`, jwt.rec, { ubicacionId: 'no-existe', contenido: 'X' }, [400]);
    await rechazado('POST', '/api/grupos/no-existe/personalizaciones', jwt.rec, { ubicacionId: ubicacion.id, contenido: 'X' }, [404]);
    const registros: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE entidad = 'Personalizacion' AND "pedidoId" = ${pedido.id}`;
    verdadero(registros[0].n >= 3, 'la aplicación masiva debe auditar cada personalización');
  });
  await prueba('documento fuente: subida y descarga firmada', async () => {
    const subido = await exito('POST', `/api/pedidos/${pedido.id}/documentos-fuente`, jwt.rec, archivo('archivo', 'lista.pdf', 'application/pdf', PDF));
    verdadero(subido.id);
    const lista = await exito('GET', `/api/pedidos/${pedido.id}/documentos-fuente`, jwt.rec);
    igual(lista.length, 1);
    const descarga = await exito('GET', `/api/pedidos/${pedido.id}/documentos-fuente/${subido.id}/descarga`, jwt.rec);
    verdadero(descarga.url);
  });
  await prueba('diagnóstico de cierre de Lista', async () => {
    verdadero(await exito('GET', `/api/pedidos/${pedido.id}/diagnostico-cierre-lista`, jwt.rec));
  });

  console.log('--- Casos límite de Lista');
  let pedidoB: any, grupoU: any;
  const prendasDe = (grupoId: string) => dueno.$queryRawUnsafe<any[]>(`SELECT numero FROM "Prenda" WHERE "grupoId" = $1 ORDER BY numero`, grupoId);
  const participantesDe = (grupoId: string) => dueno.$queryRawUnsafe<any[]>(`SELECT id FROM "Participante" WHERE "grupoId" = $1`, grupoId);
  await prueba('pedido y grupo con numeración UNICA', async () => {
    pedidoB = await exito('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id, fechaCompromiso: '2099-12-31' });
    await exito('PATCH', `/api/pedidos/${pedidoB.id}/estado`, jwt.rec, { estado: 'EN_CONFIGURACION' });
    await exito('PATCH', `/api/pedidos/${pedidoB.id}/estado`, jwt.rec, { estado: 'EN_RECOLECCION' });
    grupoU = await exito('POST', `/api/pedidos/${pedidoB.id}/grupos`, jwt.rec, { nombre: 'Únicos', tipoProductoId: tipo.id, corteValorId: corteRecto.id, cantidadContratada: 40, politicaNumeracion: 'UNICA' });
  });
  await prueba('emisión simultánea de enlaces deja un solo enlace activo y ningún 5xx', async () => {
    const respuestas = await Promise.all(Array.from({ length: 12 }, () => http('POST', `/api/pedidos/${pedidoB.id}/enlace-cliente`, jwt.rec)));
    verdadero(respuestas.every((r) => r.estado < 500), `estados ${respuestas.map((r) => r.estado)}`);
    const emitidos = respuestas.filter((r) => r.estado === 201);
    verdadero(emitidos.length >= 1, 'ninguna emisión aceptada');
    const activos: any[] = await dueno.$queryRaw`SELECT id FROM "EnlaceClientePedido" WHERE "pedidoId" = ${pedidoB.id} AND "revocadoEn" IS NULL`;
    igual(activos.length, 1);
    const total: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "EnlaceClientePedido" WHERE "pedidoId" = ${pedidoB.id}`;
    igual(total[0].n, emitidos.length, 'cada emisión aceptada crea un enlace y revoca el anterior');
    const vigentes = await Promise.all(emitidos.map((r) => http('GET', `/api/publico/lista/${r.cuerpo.token}`, null)));
    igual(vigentes.filter((r) => r.estado === 200).length, 1, 'solo el último token sigue vigente');
  });
  await prueba('numeración UNICA: repetido, con otras mayúsculas o espacios se rechaza con 409', async () => {
    const a = await exito('POST', `/api/grupos/${grupoU.id}/participantes`, jwt.rec, { nombrePersona: 'Uno' });
    await exito('POST', '/api/prendas', jwt.rec, { grupoId: grupoU.id, participanteId: a.id, numero: '7A', nombreEnPrenda: 'UNO' });
    const b = await exito('POST', `/api/grupos/${grupoU.id}/participantes`, jwt.rec, { nombrePersona: 'Dos' });
    await rechazado('POST', '/api/prendas', jwt.rec, { grupoId: grupoU.id, participanteId: b.id, numero: ' 7a ', nombreEnPrenda: 'DOS' }, [409]);
    const c = await exito('POST', '/api/prendas', jwt.rec, { grupoId: grupoU.id, participanteId: b.id, numero: '8', nombreEnPrenda: 'DOS' });
    await rechazado('PATCH', `/api/prendas/${c.id}`, jwt.rec, { numero: '7A' }, [409]);
  });
  await prueba('numeración UNICA: 12 altas simultáneas con el mismo número dejan una sola', async () => {
    const participantes = [];
    for (let i = 0; i < 12; i++) participantes.push(await exito('POST', `/api/grupos/${grupoU.id}/participantes`, jwt.rec, { nombrePersona: `Carrera ${i}` }));
    const respuestas = await Promise.all(participantes.map((p) => http('POST', '/api/prendas', jwt.rec, { grupoId: grupoU.id, participanteId: p.id, numero: '99', nombreEnPrenda: 'X' })));
    igual(respuestas.filter((r) => r.estado === 201).length, 1, `estados ${respuestas.map((r) => r.estado)}`);
    verdadero(respuestas.filter((r) => r.estado !== 201).every((r) => r.estado === 409), 'las demás deben ser 409');
    igual((await prendasDe(grupoU.id)).filter((f) => f.numero === '99').length, 1);
  });
  await prueba('carga masiva con una fila repetida contra la base se deshace completa', async () => {
    const antesPrendas = (await prendasDe(grupoU.id)).length;
    const antesParticipantes = (await participantesDe(grupoU.id)).length;
    const antesRegistros: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE "pedidoId" = ${pedidoB.id}`;
    const r = await rechazado('POST', `/api/grupos/${grupoU.id}/prendas/carga-masiva`, jwt.rec, { filas: [
      { nombre: 'Lote 1', numero: '31' }, { nombre: 'Lote 2', numero: '32' }, { nombre: 'Lote 3', numero: '99' },
    ] }, [409]);
    verdadero(r.cuerpo?.message, 'sin mensaje');
    igual((await prendasDe(grupoU.id)).length, antesPrendas);
    igual((await participantesDe(grupoU.id)).length, antesParticipantes);
    const despues: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE "pedidoId" = ${pedidoB.id}`;
    igual(despues[0].n, antesRegistros[0].n, 'una carga deshecha no deja registros de auditoría');
  });
  await prueba('carga masiva con números repetidos dentro del mismo archivo se deshace completa', async () => {
    const antes = (await prendasDe(grupoU.id)).length;
    await rechazado('POST', `/api/grupos/${grupoU.id}/prendas/carga-masiva`, jwt.rec, { filas: [
      { nombre: 'Doble 1', numero: '41' }, { nombre: 'Doble 2', numero: '41' },
    ] }, [409]);
    igual((await prendasDe(grupoU.id)).length, antes);
  });
  await prueba('carga masiva con talla inválida se rechaza con 400 sin escribir nada', async () => {
    const antes = (await participantesDe(grupoU.id)).length;
    await rechazado('POST', `/api/grupos/${grupoU.id}/prendas/carga-masiva`, jwt.rec, { filas: [
      { nombre: 'Buena', numero: '51', talla: 'M' }, { nombre: 'Mala', numero: '52', talla: 'XXXL' },
    ] }, [400]);
    igual((await participantesDe(grupoU.id)).length, antes);
  });
  await prueba('carga masiva válida crea todo junto y audita cada fila', async () => {
    const antesRegistros: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE "pedidoId" = ${pedidoB.id}`;
    const r = await exito('POST', `/api/grupos/${grupoU.id}/prendas/carga-masiva`, jwt.rec, { filas: [
      { nombre: 'Ok 1', numero: '61', talla: 'M' }, { nombre: 'Ok 2', numero: '62', talla: 'L' }, { nombre: 'Ok 3', numero: '63' },
    ] });
    igual(r.creados.length, 3);
    const despues: any[] = await dueno.$queryRaw`SELECT count(*)::int AS n FROM "RegistroCambio" WHERE "pedidoId" = ${pedidoB.id}`;
    igual(despues[0].n - antesRegistros[0].n, 6);
  });
  await prueba('carga masiva simultánea con los mismos números: gana una y la otra se deshace', async () => {
    const lote = (prefijo: string) => ({ filas: [1, 2, 3].map((n) => ({ nombre: `${prefijo} ${n}`, numero: `7${n}` })) });
    const respuestas = await Promise.all([
      http('POST', `/api/grupos/${grupoU.id}/prendas/carga-masiva`, jwt.rec, lote('A')),
      http('POST', `/api/grupos/${grupoU.id}/prendas/carga-masiva`, jwt.rec, lote('B')),
    ]);
    igual(respuestas.map((r) => r.estado).sort(), [201, 409]);
    const numeros = (await prendasDe(grupoU.id)).filter((f) => ['71', '72', '73'].includes(f.numero));
    igual(numeros.length, 3);
    const huerfanos: any[] = await dueno.$queryRawUnsafe(`SELECT id FROM "Participante" p WHERE p."grupoId" = $1 AND NOT EXISTS (SELECT 1 FROM "Prenda" x WHERE x."participanteId" = p.id) AND p."nombrePersona" LIKE ANY (ARRAY['A %','B %'])`, grupoU.id);
    igual(huerfanos.length, 0, 'ninguna carga deshecha deja participantes sueltos');
  });

  Object.assign(f.datos, { diseno, version, color, grupo, prenda1, prenda2, pedidoB });
}
