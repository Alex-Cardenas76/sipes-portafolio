import "server-only";

import type { UsuarioSesion } from "@/lib/auth/types";
import { loadData } from "@/lib/api/loadData";
import { getResumenComercial } from "@/features/comercial/api/comercial.api";
import { getEntrega } from "@/features/entrega/api/entrega.api";
import { listoParaDespacho } from "@/features/entrega/utils/disponibilidadDespacho";
import { getPreparaciones } from "@/features/preparacion/api/preparacion.api";
import { getPreparacionesDisponibles } from "@/features/notificaciones/api/notificaciones.api";
import { getPedido, getPedidos } from "@/features/pedidos/api/pedidos.api";
import type { PedidoResumen } from "@/features/pedidos/types/pedido";
import { verificar } from "./cargarOperativo";
import { fechaCalendario, fechaOperacion, ordenarPedidos, type PedidoOperativo } from "./operativo";

const CATEGORIAS = {
  DISENO: {
    observadas: "Por corregir", asignadas: "Por preparar", enRevision: "En revisión",
    aprobadas: "Aprobadas por enviar a cola", disponibles: "Disponibles para tomar",
  },
  OPERARIO_PRODUCCION: { cola: "En cola", fabricacion: "En fabricación" },
  DESPACHO: { envios: "Envíos listos", recojos: "Recojos en local" },
};

type RolTrabajo = keyof typeof CATEGORIAS;
type PedidoBase = Pick<PedidoResumen, "id" | "codigo" | "estado" | "fechaCompromiso"> & {
  cliente: Pick<PedidoResumen["cliente"], "nombreFacturacion">;
};

function fila(pedido: PedidoBase, tipo: string, motivo: string, accion: string, destino: string, href?: string) {
  return {
    pedido: {
      id: pedido.id, codigo: pedido.codigo, cliente: pedido.cliente.nombreFacturacion,
      estado: pedido.estado, fecha: fechaCalendario(pedido.fechaCompromiso), pendientes: [],
    } satisfies PedidoOperativo,
    pendiente: { tipo, motivo, accion, destino, href },
  };
}

export async function cargarTrabajo(usuario: UsuarioSesion & { rol: RolTrabajo }) {
  const { rol } = usuario;
  const hoy = fechaOperacion();
  const categorias = Object.entries(CATEGORIAS[rol]);
  const estados = rol === "DISENO" ? ["EN_DISENO"]
    : rol === "OPERARIO_PRODUCCION" ? ["COLA_PRODUCCION", "EN_PRODUCCION"]
      : ["LISTO_PARA_ENTREGA"];
  const consultas = await Promise.all(estados.map((estado) => loadData(() => getPedidos({
    estado,
    disenadorId: rol === "DISENO" ? usuario.id : undefined,
  }))));
  const error = consultas.some(({ error }) => Boolean(error));
  const pedidos = consultas.flatMap(({ data }) => data ?? []);
  const filas: ReturnType<typeof fila>[] = [];
  let parcial = false;

  if (rol === "DISENO") {
    const disponibles = await loadData(getPreparacionesDisponibles);
    parcial = Boolean(disponibles.error) || (disponibles.data?.length ?? 0) >= 200;
    const asignados = new Set(pedidos.map(({ id }) => id));
    for (const pedido of disponibles.data ?? []) {
      if (asignados.has(pedido.id)) continue;
      const base = { ...pedido, estado: "EN_DISENO" as const, cliente: { nombreFacturacion: "—" } };
      const motivo = pedido.nombreProyecto ? `Preparación sin diseñador · ${pedido.nombreProyecto}` : "Preparación sin diseñador";
      filas.push(fila(base, "disponibles", motivo, "Ir a preparaciones disponibles", "", "/notificaciones#titulo-cola-general"));
    }
    await verificar(pedidos, async (pedido) => {
      const { data } = await loadData(() => getPreparaciones(pedido.id));
      if (!data) {
        parcial = true;
        filas.push(fila(pedido, "sinVerificar", "Estado de preparación sin verificar", "Ver preparación", "/preparacion"));
        return;
      }
      const vigente = data.reduce<(typeof data)[number] | undefined>(
        (ultima, actual) => actual.estado !== "INVALIDADA" && (!ultima || actual.numero > ultima.numero) ? actual : ultima,
        undefined,
      );
      const destino = vigente ? `/preparacion/${encodeURIComponent(vigente.id)}` : "/preparacion";
      switch (vigente?.estado) {
        case "OBSERVADA":
          filas.push(fila(pedido, "observadas", "Recepción observó la preparación", "Ver observación", destino));
          break;
        case "PARA_REVISION":
          filas.push(fila(pedido, "enRevision", "Esperando revisión de Recepción", "Ver preparación", destino));
          break;
        case "APROBADA":
          filas.push(fila(pedido, "aprobadas", "Preparación aprobada, pendiente de pasar a cola", "Abrir pedido", ""));
          break;
        default:
          filas.push(fila(pedido, "asignadas", vigente ? "Preparación en borrador" : "Preparación por iniciar", "Abrir preparación", destino));
      }
    });
  } else if (rol === "OPERARIO_PRODUCCION") {
    for (const pedido of pedidos) {
      const enCola = pedido.estado === "COLA_PRODUCCION";
      filas.push(fila(pedido, enCola ? "cola" : "fabricacion", enCola ? "Pendiente de iniciar producción" : "Fabricación en curso", "Ver producción", "/produccion"));
    }
  } else {
    await verificar(pedidos, async (pedido) => {
      const entrega = await loadData(() => getEntrega(pedido.id));
      if (entrega.error) { parcial = true; return; }
      if (!entrega.data || entrega.data.entregadoAgenciaEn) return;
      const recojo = entrega.data.modalidad === "RECOJO_EN_LOCAL";
      if (recojo && !listoParaDespacho(entrega.data, null)) return;
      const detalle = await loadData(() => getPedido(pedido.id));
      const cerrado = detalle.data?.bloques.some((bloque) => bloque.tipo === "COMERCIAL" && bloque.estado === "CERRADO") ?? null;
      if (cerrado === null) parcial = true;
      if (!listoParaDespacho(entrega.data, cerrado)) return;
      if (!recojo) {
        filas.push(fila(pedido, "envios", "Pedido listo para despachar", "Ver datos de envío", "/entrega"));
        return;
      }
      let motivo = cerrado ? "Recojo con pago completo" : "Recojo pendiente de verificar pago";
      if (cerrado === false) {
        const { data } = await loadData(() => getResumenComercial(pedido.id));
        const saldo = Number(data?.saldo);
        if (data?.confirmacionActiva?.estado === "FIRMADA" && Number.isFinite(saldo) && saldo > 0) {
          motivo = `Saldo por cobrar en local · S/ ${data.saldo}`;
        }
      }
      filas.push(fila(pedido, "recojos", motivo, "Ver recojo", "/entrega"));
    });
  }

  const porId = new Map(filas.map((item) => [item.pedido.id, item]));
  const ordenadas = ordenarPedidos(filas.map(({ pedido }) => pedido), hoy).map(({ id }) => porId.get(id)!);
  return { categorias, filas: ordenadas, hoy, error, parcial };
}
