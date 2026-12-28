"use server";
import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import type { Esquema } from "@/types/api";
import { SipesApiError } from "@/lib/api/http";
import * as api from "../api/portal.api";
async function ejecutar<T>(token: string, op: () => Promise<T>): Promise<ResultadoAccion<T>> {
  try {
    const data = await op();
    revalidatePath(`/lista/${token}`);
    return { ok: true, data };
  } catch (error) {
    if (error instanceof SipesApiError && error.status >= 500)
      return { ok: false, error: "No pudimos completar la operación. Inténtalo nuevamente." };
    return resultadoDeError(error, "No se pudo actualizar la lista. Inténtalo nuevamente.");
  }
}
export async function actionCrearParticipante(token: string, grupoId: string, nombre: string) {
  return ejecutar(token, () => api.crearParticipante(token, grupoId, nombre.trim()));
}
export async function actionActualizarParticipante(token: string, id: string, nombre: string) {
  return ejecutar(token, () => api.actualizarParticipante(token, id, nombre.trim()));
}
export async function actionEliminarParticipante(token: string, id: string) {
  return ejecutar(token, () => api.eliminarParticipante(token, id));
}
export async function actionCrearPrenda(token: string, datos: Esquema<"CreatePrendaDto">) {
  return ejecutar(token, () => api.crearPrenda(token, datos));
}
export async function actionActualizarPrenda(token: string, id: string, datos: Esquema<"UpdatePrendaDto">) {
  return ejecutar(token, () => api.actualizarPrenda(token, id, datos));
}
export async function actionEliminarPrenda(token: string, id: string) {
  return ejecutar(token, () => api.eliminarPrenda(token, id));
}
export async function actionCrearPersonalizacion(token: string, datos: api.NuevaPersonalizacionPortal) {
  return ejecutar(token, () => api.crearPersonalizacion(token, datos));
}
export async function actionEliminarPersonalizacion(token: string, id: string) {
  return ejecutar(token, () => api.eliminarPersonalizacion(token, id));
}
export async function actionCrearExcepcion(token: string, datos: api.NuevaExcepcionPortal) {
  return ejecutar(token, () => api.crearExcepcion(token, datos));
}
export async function actionEliminarExcepcion(token: string, id: string) {
  return ejecutar(token, () => api.eliminarExcepcion(token, id));
}
export async function actionConfirmarLista(token: string) {
  return ejecutar(token, () => api.confirmarLista(token));
}

/** Lecturas sin revalidatePath: no deben provocar que la página se vuelva a pedir al servidor. */
export async function actionListarDisenos(token: string): Promise<ResultadoAccion<api.DisenoPortal[]>> {
  try {
    return { ok: true, data: await api.getDisenosPortal(token) };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron actualizar los diseños.");
  }
}

export async function actionObtenerImagenMockup(
  token: string,
  versionId: string,
): Promise<ResultadoAccion<Esquema<"ImagenMockupPortalRespuesta">>> {
  try {
    return { ok: true, data: await api.getImagenMockup(token, versionId) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo abrir el diseño.");
  }
}
