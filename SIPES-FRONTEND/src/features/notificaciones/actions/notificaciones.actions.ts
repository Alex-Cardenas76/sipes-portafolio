"use server";

import { revalidatePath } from "next/cache";
import { getUserFromToken } from "@/lib/auth/session";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import { getNotificaciones, getPreparacionesDisponibles, marcarNotificacionLeida, marcarTodasLeidas, tomarPreparacion } from "../api/notificaciones.api";

function refrescarNotificaciones(pedidoId?: string) {
  revalidatePath("/notificaciones");
  if (pedidoId) revalidatePath(`/pedidos/${encodeURIComponent(pedidoId)}/notificaciones`);
}

export async function actionMarcarLeida(id: string, pedidoId?: string): Promise<ResultadoAccion> {
  try {
    const aviso = await marcarNotificacionLeida(id, pedidoId);
    refrescarNotificaciones(aviso.pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo marcar la notificación como leída.");
  }
}

export async function actionMarcarTodasLeidas(pedidoId?: string): Promise<ResultadoAccion> {
  try {
    await marcarTodasLeidas(pedidoId);
    refrescarNotificaciones(pedidoId);
    if (pedidoId === undefined) revalidatePath("/pedidos/[id]/notificaciones", "page");
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron marcar las notificaciones como leídas.");
  }
}

export async function actionContarNoLeidas(pedidoId?: string): Promise<ResultadoAccion<{ total: number }>> {
  try {
    const usuario = await getUserFromToken();
    const [notificaciones, disponibles] = await Promise.all([
      getNotificaciones(true, pedidoId),
      pedidoId === undefined && usuario?.rol === "DISENO" ? getPreparacionesDisponibles().catch(() => []) : Promise.resolve([]),
    ]);
    return { ok: true, data: { total: notificaciones.length + disponibles.length } };
  } catch (error) {
    return resultadoDeError(error, "No se pudo consultar las notificaciones.");
  }
}
export async function actionTomarPreparacion(pedidoId: string): Promise<ResultadoAccion<{ pedidoId: string }>> {
  try {
    const data = await tomarPreparacion(pedidoId);
    revalidatePath("/notificaciones");
    revalidatePath(`/pedidos/${encodeURIComponent(pedidoId)}`, "layout");
    return { ok: true, data };
  } catch (error) {
    return resultadoDeError(error, "No se pudo tomar la preparación.");
  }
}
