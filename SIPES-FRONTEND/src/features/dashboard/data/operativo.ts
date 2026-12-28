import type { EstadoPedido } from "@/types/pedido";
import { esEstadoTerminal } from "@/lib/pedidos/estados";

export const MOTIVOS = {
  revision: "Confirmaciones por emitir",
  confirmacion: "Confirmaciones sin aceptar",
  adelanto: "Adelantos pendientes",
  preparacion: "Preparaciones por aprobar",
  envio: "Envíos por confirmar",
  vencido: "Entregas vencidas",
  disenador: "Preparaciones sin diseñador",
} as const;
export type Motivo = keyof typeof MOTIVOS;
export interface Pendiente {
  tipo: Motivo;
  motivo: string;
  accion: string;
  destino: string;
}
export interface PedidoOperativo {
  id: string;
  codigo: string;
  cliente: string;
  estado: EstadoPedido;
  fecha: string | null;
  pendientes: Pendiente[];
}
export interface Cobertura {
  total: number;
  verificados: number;
}
export interface DatosOperativos {
  pedidos: PedidoOperativo[];
  error: string | null;
  cobertura: Record<"comercial" | "preparacion" | "envio", Cobertura>;
  hoy: string;
}

// SIPES opera por fecha de calendario en Perú; no se comparan horas ni fechas UTC.
export function fechaOperacion(ahora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

export function fechaCalendario(fecha: string | null): string | null {
  const dia = fecha?.slice(0, 10);
  return dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) && Number.isFinite(Date.parse(dia)) && new Date(dia).toISOString().slice(0, 10) === dia ? dia : null;
}

export function estaVencido(pedido: PedidoOperativo, hoy: string): boolean {
  return !esEstadoTerminal(pedido.estado) && Boolean(pedido.fecha && pedido.fecha < hoy);
}

export function ordenarPedidos(pedidos: readonly PedidoOperativo[], hoy: string): PedidoOperativo[] {
  return [...pedidos].sort((a, b) => Number(estaVencido(b, hoy)) - Number(estaVencido(a, hoy)) ||
    (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999") || a.codigo.localeCompare(b.codigo, "es"));
}

export function agregarVencimiento(pedido: PedidoOperativo, hoy: string) {
  if (estaVencido(pedido, hoy)) pedido.pendientes.push({ tipo: "vencido", motivo: "Fecha de entrega vencida; pedido aún no entregado", accion: "Revisar pedido", destino: "" });
}

export function enlacePedido(pedido: PedidoOperativo, destino = ""): string {
  return `/pedidos/${encodeURIComponent(pedido.id)}${destino}`;
}
