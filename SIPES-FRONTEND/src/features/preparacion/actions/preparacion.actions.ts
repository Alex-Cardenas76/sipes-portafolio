"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError } from "@/lib/api/errores";
import type { ResultadoAccion } from "@/lib/api/resultado";
import * as api from "../api/preparacion.api";
import { mockupsDePreparacion } from "../api/mockups-referencia";

async function ejecutar(pedidoId: string, op: () => Promise<api.Preparacion | unknown>): Promise<ResultadoAccion<api.Preparacion>> {
  try { const data = await op() as api.Preparacion; revalidatePath(`/pedidos/${pedidoId}/preparacion`); revalidatePath(`/pedidos/${pedidoId}`, "layout"); return { ok: true, data }; }
  catch (error) { return resultadoDeError(error, "No se pudo guardar la preparación."); }
}
export async function actionCrearPreparacion(pedidoId: string) { return ejecutar(pedidoId, () => api.crearPreparacion(pedidoId)); }
export async function actionGuardarEnlaces(pedidoId: string, id: string, enlaces: api.EnlacesPreparacion) {
  return ejecutar(pedidoId, () => api.guardarEnlaces(id, enlaces));
}
export async function actionGuardarParte(pedidoId: string, id: string, parteId: string | null, form: FormData) { return ejecutar(pedidoId, () => parteId ? api.actualizarParte(id, parteId, form) : api.crearParte(id, form)); }
export async function actionEliminarParte(pedidoId: string, id: string, parteId: string) { return ejecutar(pedidoId, () => api.eliminarParte(id, parteId)); }
export async function actionPreparacion(pedidoId: string, id: string, accion: "enviar-revision" | "aprobar", cuerpo: object = {}) { return ejecutar(pedidoId, () => api.ejecutarPreparacion(id, accion, cuerpo)); }
export async function actionVerificarParte(pedidoId: string, id: string, parteId: string) { return ejecutar(pedidoId, () => api.verificarParte(id, parteId)); }
export async function actionObservarPreparacion(pedidoId: string, id: string, comentario: string) { return ejecutar(pedidoId, () => api.observarPreparacion(id, comentario)); }
export async function actionReferenciaPreparacion(id: string): Promise<ResultadoAccion<api.ReferenciaPreparacion>> {
  try {
    return { ok: true, data: await api.getReferenciaPreparacion(id) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo cargar la lista de referencia.");
  }
}
export async function actionMockupsPreparacion(id: string) {
  try { return { ok: true as const, data: await mockupsDePreparacion(id) }; }
  catch (error) { return resultadoDeError(error, "No se pudieron cargar los mockups."); }
}
