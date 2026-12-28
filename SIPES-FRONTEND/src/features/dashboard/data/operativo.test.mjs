import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

// Carga el código real con GET simulados, sin sesión, servidor ni escrituras.
function cargar(ruta, mocks = {}) {
  const archivo = resolve(raiz, ruta);
  const codigo = ts.transpileModule(readFileSync(archivo, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const modulo = { exports: {} };
  runInNewContext(codigo, { module: modulo, exports: modulo.exports, Intl, Date, URLSearchParams,
    require: (nombre) => {
      if (Object.hasOwn(mocks, nombre)) return mocks[nombre];
      if (nombre === "server-only") return {};
      if (nombre.startsWith("@/")) return cargar(`${nombre.slice(2)}.ts`, mocks);
      if (nombre.startsWith(".")) return cargar(`${resolve(dirname(archivo), nombre)}.ts`, mocks);
      return require(nombre);
    },
  }, { filename: archivo });
  return modulo.exports;
}

const operativo = cargar("features/dashboard/data/operativo.ts");
const base = (id, estado = "EN_REVISION", extra = {}) => ({ id, codigo: `SUB-${id}`, estado,
  cliente: { nombreFacturacion: `Cliente ${id}` }, fechaCompromiso: "2026-01-01", disenador: null, ...extra });
const resumen = (estado, pendiente = "0.00", completo = true) => ({
  confirmacionActiva: estado ? { id: "confirmacion/1", version: 1, estado } : null,
  adelantoPendiente: pendiente, adelantoCompleto: completo,
});

test("Despacho separa recojos y envíos habilitados, y solo consulta el saldo del recojo", async () => {
  const consultados = [];
  const cargarDatos = cargar("features/dashboard/data/cargarTrabajo.ts", {
    "@/features/pedidos/api/pedidos.api": {
      getPedidos: async () => ["recojo", "envio", "bloqueado"].map((id) => base(id, "LISTO_PARA_ENTREGA")),
      getPedido: async (id) => ({ bloques: [{ tipo: "COMERCIAL", estado: id === "envio" ? "CERRADO" : "ABIERTO" }] }),
    },
    "@/features/entrega/api/entrega.api": { getEntrega: async (id) => ({
      modalidad: id === "recojo" ? "RECOJO_EN_LOCAL" : "ENVIO_PROVINCIA",
      nombreCompleto: "Cliente", dni: "12345678", celular: "900000000",
      departamento: "Lima", provincia: "Lima", distrito: "Lima", agencia: "Agencia",
    }) },
    "@/features/comercial/api/comercial.api": { getResumenComercial: async (id) => {
      consultados.push(id);
      return { ...resumen("FIRMADA"), saldo: "25.00" };
    } },
    "@/features/preparacion/api/preparacion.api": {},
    "@/features/notificaciones/api/notificaciones.api": {},
    "@/lib/api/loadData": { loadData: async (fn) => ({ data: await fn(), error: null }) },
  }).cargarTrabajo;
  const datos = await cargarDatos({ rol: "DESPACHO", id: "despacho" });
  assert.deepEqual(consultados, ["recojo"]);
  assert.equal(datos.filas.map(({ pendiente }) => pendiente.tipo).join(","), "envios,recojos");
  assert.match(datos.filas[1].pendiente.motivo, /25\.00/);
});

function loader(pedidos, opciones = {}) {
  return cargar("features/dashboard/data/cargarOperativo.ts", {
    "@/features/pedidos/api/pedidos.api": { getPedidos: async () => pedidos },
    "@/features/comercial/api/comercial.api": { getResumenComercial: opciones.comercial ?? (async () => resumen(null)) },
    "@/features/preparacion/api/preparacion.api": { getPreparaciones: opciones.preparacion ?? (async () => []) },
    "@/features/entrega/api/entrega.api": { getEntrega: opciones.entrega ?? (async () => null) },
    "@/lib/api/loadData": { loadData: async (fn) => {
      try { return { data: await fn(), error: null }; }
      catch { return { data: null, error: "Servicio no disponible" }; }
    } },
  }).cargarOperativo;
}

test("vencimientos: excluye terminales, hoy y sin fecha; ordena vencidos y fechas próximas", () => {
  const pedido = (id, fecha, estado = "EN_REVISION") => ({ id, codigo: id, fecha, estado, pendientes: [] });
  const items = [pedido("sin", null), pedido("futuro", "2026-12-07"), pedido("hoy", "2026-12-06"),
    pedido("vencido", "2026-12-01"), pedido("entregado", "2026-01-01", "ENTREGADO"), pedido("cancelado", "2026-01-01", "CANCELADO")];
  assert.equal(operativo.estaVencido(items[3], "2026-12-06"), true);
  for (const item of items.filter((item) => item.id !== "vencido")) assert.equal(operativo.estaVencido(item, "2026-12-06"), false);
  assert.equal(operativo.ordenarPedidos(items, "2026-12-06")[0].id, "vencido");
  assert.equal(operativo.ordenarPedidos(items.slice(0, 4), "2026-12-06").map((item) => item.id).join(","), "vencido,hoy,futuro,sin");
  assert.equal(operativo.fechaOperacion(new Date("2026-12-06T03:00:00Z")), "2026-12-05");
  assert.equal(operativo.fechaCalendario("2026-12-06T00:00:00.000Z"), "2026-12-06");
  assert.equal(operativo.fechaCalendario("sin fecha"), null);
  assert.equal(operativo.fechaCalendario("2026-02-30"), null);
});

test("los enlaces de pedidos codifican los identificadores", () => {
  assert.equal(operativo.enlacePedido({ id: "a/b" }, "/datos"), "/pedidos/a%2Fb/datos");
});

test("comercial: no confunde borrador, ausencia, reemplazo ni adelanto completo con pendientes", async () => {
  const estados = [null, "BORRADOR", "GENERADA", "ENVIADA", "FIRMADA", "RECHAZADA", "REEMPLAZADA", "ANULADA"];
  const cargarDatos = loader(estados.map((_, i) => base(String(i))), { comercial: async (id) => resumen(estados[Number(id)], "20.00", false) });
  const datos = await cargarDatos();
  assert.equal(datos.pedidos.filter((p) => p.pendientes.some((i) => i.tipo === "confirmacion")).map((p) => p.id).sort().join(","), "2,3");
  assert.equal(datos.pedidos.filter((p) => p.pendientes.some((i) => i.tipo === "adelanto")).map((p) => p.id).join(","), "4");
  const sinDeuda = await loader([base("1")], { comercial: async () => resumen("FIRMADA", "0.00", true) })();
  assert.equal(sinDeuda.pedidos[0].pendientes.some((i) => i.tipo === "adelanto"), false);
});

test("la vista personal verifica solo pedidos del recepcionista responsable", async () => {
  const pedidos = [base("1", "EN_REVISION", { responsableInterno: { id: "rec-1" } }), base("2", "EN_REVISION", { responsableInterno: { id: "rec-2" } })];
  const consultados = [];
  const datos = await loader(pedidos, { comercial: async (id) => { consultados.push(id); return resumen("FIRMADA", "10.00", false); } })("rec-1");
  assert.equal(datos.pedidos.map((pedido) => pedido.id).join(","), "1");
  assert.equal(consultados.join(","), "1");
  assert.equal(datos.cobertura.comercial.total, 1);
});

test("preparación: ignora invalidadas; pendiente solo PARA_REVISION y sin diseñador solo sin aprobada", async () => {
  const pedidos = [base("1", "EN_DISENO"), base("2", "EN_DISENO"), base("3", "EN_DISENO", { disenador: { id: "d" } })];
  const datos = await loader(pedidos, { preparacion: async (id) => id === "1" ? [{ id: "old", numero: 1, estado: "PARA_REVISION" }, { id: "new", numero: 2, estado: "APROBADA" }]
    : [{ id: "invalidada", numero: 4, estado: "INVALIDADA" }, { id: "vigente", numero: 3, estado: "PARA_REVISION" }] })();
  const porId = Object.fromEntries(datos.pedidos.map((pedido) => [pedido.id, pedido]));
  assert.equal(porId["1"].pendientes.some((i) => ["disenador", "preparacion"].includes(i.tipo)), false);
  assert.ok(porId["2"].pendientes.some((i) => i.tipo === "disenador"));
  assert.ok(porId["2"].pendientes.some((i) => i.tipo === "preparacion" && i.destino.endsWith("/vigente")));
  assert.equal(porId["3"].pendientes.some((i) => i.tipo === "disenador"), false);
});

test("envíos: exige despacho registrado, excluye recojo y pedidos entregados", async () => {
  const pedidos = [base("1", "LISTO_PARA_ENTREGA"), base("2", "LISTO_PARA_ENTREGA"), base("3", "LISTO_PARA_ENTREGA"), base("4", "ENTREGADO")];
  const datos = await loader(pedidos, { entrega: async (id) => ({ modalidad: id === "1" ? "RECOJO_EN_LOCAL" : "ENVIO_PROVINCIA", entregadoAgenciaEn: id === "3" ? null : "2026-01-01" }) })();
  assert.equal(datos.pedidos.filter((p) => p.pendientes.some((i) => i.tipo === "envio")).map((p) => p.id).join(","), "2");
});

test("consulta todos los pedidos con hasta cuatro solicitudes simultáneas y distingue los fallos", async () => {
  let activas = 0;
  let maximo = 0;
  let consultas = 0;
  const datos = await loader(Array.from({ length: 30 }, (_, i) => base(String(i))), { comercial: async (id) => {
    consultas++; activas++; maximo = Math.max(maximo, activas);
    await new Promise((resolve) => setTimeout(resolve, 1));
    activas--;
    if (id === "0") throw Error("fallo");
    return resumen("FIRMADA", "10.00", false);
  } })();
  assert.equal(consultas, 30);
  assert.ok(maximo <= 4);
  assert.equal(datos.cobertura.comercial.total, 30);
  assert.equal(datos.cobertura.comercial.verificados, 29);
  assert.equal(datos.pedidos.filter((p) => p.pendientes.some((i) => i.tipo === "adelanto")).length, 29);
  const error = await cargar("features/dashboard/data/cargarOperativo.ts", {
    "@/features/pedidos/api/pedidos.api": { getPedidos: async () => { throw Error("fallo"); } },
    "@/lib/api/loadData": { loadData: async () => ({ data: null, error: "Consulta no disponible" }) },
    "@/features/comercial/api/comercial.api": {}, "@/features/preparacion/api/preparacion.api": {}, "@/features/entrega/api/entrega.api": {},
  }).cargarOperativo();
  assert.equal(error.error, "Consulta no disponible");
  assert.equal(error.pedidos.length, 0);
});
