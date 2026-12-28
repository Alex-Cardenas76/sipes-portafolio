"use server";

import { revalidatePath } from "next/cache";
import { SipesApiError } from "@/lib/api/http";
import {
  atenderSolicitud,
  acusarVersion,
  compararVersiones,
  crearSolicitud,
} from "../api/historial.api";
import type { AreaAcuse, ComparacionVersiones } from "../types/historial";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function errorMessage(error: unknown, fallback: string) {
  return error instanceof SipesApiError ? error.message : fallback;
}

export async function actionCompararVersiones(
  pedidoId: string,
  tipo: "DISENO" | "LISTA" | "COMERCIAL",
  desde: number,
  hasta: number,
): Promise<ActionResult<ComparacionVersiones>> {
  if (!Number.isInteger(desde) || !Number.isInteger(hasta) || desde < 1 || hasta < 1) {
    return { ok: false, error: "Indica dos números de versión válidos." };
  }
  try {
    return { ok: true, data: await compararVersiones(pedidoId, tipo, desde, hasta) };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "No se pudieron comparar las versiones.") };
  }
}

export async function actionAcusarVersion(
  pedidoId: string,
  versionId: string,
  area?: AreaAcuse,
): Promise<ActionResult<unknown>> {
  try {
    const data = await acusarVersion(pedidoId, versionId, area);
    revalidatePath(`/pedidos/${pedidoId}/historial`);
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "No se pudo registrar el acuse.") };
  }
}

export async function actionCrearSolicitud(
  pedidoId: string,
  data: { descripcion: string; solicitanteNombre: string; prendaId?: string },
): Promise<ActionResult<unknown>> {
  if (!data.descripcion.trim() || !data.solicitanteNombre.trim()) {
    return { ok: false, error: "La descripción y el solicitante son obligatorios." };
  }
  try {
    const solicitud = await crearSolicitud(pedidoId, {
      descripcion: data.descripcion.trim(),
      solicitanteNombre: data.solicitanteNombre.trim(),
      ...(data.prendaId?.trim() ? { prendaId: data.prendaId.trim() } : {}),
    });
    revalidatePath(`/pedidos/${pedidoId}/historial`);
    return { ok: true, data: solicitud };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "No se pudo registrar la solicitud.") };
  }
}

export async function actionAtenderSolicitud(
  pedidoId: string,
  solicitudId: string,
): Promise<ActionResult<unknown>> {
  try {
    const solicitud = await atenderSolicitud(solicitudId);
    revalidatePath(`/pedidos/${pedidoId}/historial`);
    return { ok: true, data: solicitud };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "No se pudo atender la solicitud.") };
  }
}
