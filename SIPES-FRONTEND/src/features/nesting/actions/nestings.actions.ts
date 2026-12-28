"use server";
import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import type { Esquema } from "@/types/api";
import * as api from "../api/nestings.api";
async function ejecutar<T>(id: string, op: () => Promise<T>): Promise<ResultadoAccion<T>> {
  try {
    const data = await op();
    revalidatePath("/taller/nestings");
    revalidatePath(`/taller/nestings/${id}`);
    return { ok: true, data };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar la distribución.");
  }
}
export async function actionCrearNesting(form: FormData): Promise<ResultadoAccion<api.Nesting>> {
  try {
    const data = await api.crearNesting(form);
    revalidatePath("/taller/nestings");
    return { ok: true, data };
  } catch (error) {
    return resultadoDeError(error, "No se pudo crear la distribución.");
  }
}
export async function actionActualizarLargo(id: string, largo: number) {
  return ejecutar(id, () => api.actualizarNesting(id, largo));
}
export async function actionAgregarParte(id: string, data: Esquema<"CrearParteNestingDto">) {
  return ejecutar(id, () => api.agregarParte(id, data));
}
export async function actionQuitarParte(id: string, parteId: string) {
  return ejecutar(id, () => api.quitarParte(id, parteId));
}
export async function actionBuscarPreparaciones(pedidoId: string): Promise<ResultadoAccion<api.Preparacion[]>> {
  try {
    return { ok: true, data: await api.getPreparaciones(pedidoId) };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron cargar las preparaciones.");
  }
}
export async function actionPreviewNesting(id: string): Promise<ResultadoAccion<{ url: string; expiraEnSegundos: number }>> {
  try {
    return { ok: true, data: await api.getPreview(id) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo cargar la vista previa.");
  }
}
