import "server-only";
import { getPedidos } from "@/features/pedidos/api/pedidos.api";
import { getResumenComercial } from "@/features/comercial/api/comercial.api";
import { getPreparaciones } from "@/features/preparacion/api/preparacion.api";
import { getEntrega } from "@/features/entrega/api/entrega.api";
import { loadData } from "@/lib/api/loadData";
import { agregarVencimiento, fechaCalendario, fechaOperacion, ordenarPedidos, type DatosOperativos, type PedidoOperativo } from "./operativo";

// Cuatro GET simultáneos como máximo; cada pedido consulta solo el servicio de su etapa.
export async function verificar<T>(items: T[], tarea: (item: T) => Promise<void>) {
  let indice = 0;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (indice < items.length) await tarea(items[indice++]);
  }));
}

export async function cargarOperativo(responsableId?: string): Promise<DatosOperativos> {
  const hoy = fechaOperacion();
  const resultado = await loadData(() => getPedidos());
  const cobertura: DatosOperativos["cobertura"] = {
    comercial: { total: 0, verificados: 0 }, preparacion: { total: 0, verificados: 0 }, envio: { total: 0, verificados: 0 },
  };
  if (!resultado.data) return { pedidos: [], cobertura, hoy, error: resultado.error ?? "No se pudieron consultar los pedidos." };
  const reales = resultado.data.filter((pedido) => !responsableId || pedido.responsableInterno?.id === responsableId);
  const originales = new Map(reales.map((pedido) => [pedido.id, pedido]));
  const pedidos = ordenarPedidos(reales.map((pedido): PedidoOperativo => ({
    id: pedido.id, codigo: pedido.codigo, cliente: pedido.cliente.nombreFacturacion,
    estado: pedido.estado, fecha: fechaCalendario(pedido.fechaCompromiso),
    pendientes: [],
  })), hoy);
  pedidos.forEach((pedido) => agregarVencimiento(pedido, hoy));
  const grupos = [
    { nombre: "comercial", estado: "EN_REVISION" },
    { nombre: "preparacion", estado: "EN_DISENO" },
    { nombre: "envio", estado: "LISTO_PARA_ENTREGA" },
  ] as const;
  const trabajos = grupos.flatMap(({ nombre, estado }) => {
    const candidatos = pedidos.filter((pedido) => pedido.estado === estado);
    cobertura[nombre].total = candidatos.length;
    return candidatos.map((pedido) => ({ nombre, pedido }));
  });
  await verificar(trabajos, async ({ nombre, pedido }) => {
    if (nombre === "comercial") {
      const { data } = await loadData(() => getResumenComercial(pedido.id));
      if (!data) return;
      cobertura.comercial.verificados++;
      const confirmacion = data.confirmacionActiva;
      if (!confirmacion || confirmacion.estado === "BORRADOR") pedido.pendientes.push({
        tipo: "revision", motivo: "Confirmación pendiente de emitir", accion: "Revisar comercial", destino: "/comercial",
      });
      if (confirmacion && ["GENERADA", "ENVIADA"].includes(confirmacion.estado)) pedido.pendientes.push({
        tipo: "confirmacion", motivo: `Confirmación v${confirmacion.version} sin aceptación registrada`,
        accion: "Registrar aceptación", destino: `/comercial/confirmaciones/${encodeURIComponent(confirmacion.id)}`,
      });
      if (confirmacion?.estado === "FIRMADA" && data.adelantoCompleto === false && data.adelantoPendiente !== null && Number(data.adelantoPendiente) > 0) pedido.pendientes.push({
        tipo: "adelanto", motivo: `Adelanto pendiente: S/ ${data.adelantoPendiente}`, accion: "Revisar pagos", destino: "/comercial",
      });
    } else if (nombre === "preparacion") {
      const { data } = await loadData(() => getPreparaciones(pedido.id));
      if (!data) return;
      cobertura.preparacion.verificados++;
      const vigente = [...data].filter((item) => item.estado !== "INVALIDADA").sort((a, b) => b.numero - a.numero)[0];
      if (vigente?.estado === "PARA_REVISION") pedido.pendientes.push({
        tipo: "preparacion", motivo: `Preparación #${vigente.numero} enviada a revisión`, accion: "Revisar preparación", destino: `/preparacion/${encodeURIComponent(vigente.id)}`,
      });
      if (!originales.get(pedido.id)?.disenador && vigente?.estado !== "APROBADA") pedido.pendientes.push({
        tipo: "disenador", motivo: "Pedido en diseño técnico sin diseñador principal asignado", accion: "Asignar diseñador", destino: "/datos",
      });
    } else {
      const resultado = await loadData(() => getEntrega(pedido.id));
      if (resultado.error) return;
      cobertura.envio.verificados++;
      const entrega = resultado.data;
      if (entrega && entrega.modalidad !== "RECOJO_EN_LOCAL" && entrega.entregadoAgenciaEn) pedido.pendientes.push({
        tipo: "envio", motivo: "Enviado a la agencia; recepción del cliente sin confirmar", accion: "Confirmar recepción", destino: "/entrega",
      });
    }
  });
  return { pedidos, cobertura, hoy, error: null };
}
