"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import type { Esquema } from "@/types/api";
import * as api from "../api/disenos.api";
import type { NuevoDiseno } from "../api/disenos.api";

async function ejecutar<T>(pedidoId: string, operacion: () => Promise<T>): Promise<ResultadoAccion<T>> {
  try { const data = await operacion(); revalidatePath(`/pedidos/${pedidoId}/disenos`); revalidatePath(`/pedidos/${pedidoId}`, "layout"); return { ok: true, data }; }
  catch (error) { return resultadoDeError(error, "No se pudo guardar el diseño."); }
}
export async function actionCrearDiseno(pedidoId: string, body: NuevoDiseno) { return ejecutar(pedidoId, () => api.crearDiseno(pedidoId, body)); }
export async function actionActualizarDiseno(pedidoId: string, id: string, body: Esquema<"ActualizarDisenoDto">) { return ejecutar(pedidoId, () => api.actualizarDiseno(id, body)); }
export async function actionActualizarProductos(pedidoId: string, id: string, ids: string[]) { return ejecutar(pedidoId, () => api.actualizarProductos(id, ids)); }
export async function actionEliminarDiseno(pedidoId: string, id: string) { return ejecutar(pedidoId, () => api.eliminarDiseno(id)); }
export async function actionGuardarConfiguracion(pedidoId: string, id: string, valores: Esquema<"ValorConfiguracionDto">[]) { return ejecutar(pedidoId, () => api.guardarConfiguracion(id, valores)); }
export async function actionCrearVersion(pedidoId: string, id: string, archivo: File) { return ejecutar(pedidoId, () => api.crearVersion(id, archivo)); }
export async function actionReemplazarImagen(pedidoId: string, id: string, archivo: File) { return ejecutar(pedidoId, () => api.reemplazarImagen(id, archivo)); }
export async function actionCambiarEstadoVersion(pedidoId: string, id: string, estado: "proponer" | "aprobar") { return ejecutar(pedidoId, () => api.cambiarEstadoVersion(id, estado)); }
export async function actionRechazarVersion(pedidoId: string, id: string, motivo: string) { return ejecutar(pedidoId, () => api.rechazarVersion(id, motivo)); }
export async function actionCrearColor(pedidoId: string, body: Esquema<"CrearColorPedidoDto">) { return ejecutar(pedidoId, () => api.crearColorPedido(pedidoId, body)); }
export async function actionActualizarColor(pedidoId: string, id: string, body: Esquema<"ActualizarColorPedidoDto">) { return ejecutar(pedidoId, () => api.actualizarColorPedido(id, body)); }
export async function actionEliminarColorPedido(pedidoId: string, id: string) { return ejecutar(pedidoId, () => api.eliminarColorPedido(id)); }
export async function actionVincularColor(pedidoId: string, versionId: string, body: Esquema<"VincularColorVersionDto">) { return ejecutar(pedidoId, () => api.vincularColor(versionId, body)); }
export async function actionActualizarColorVersion(pedidoId: string, id: string, body: Esquema<"ActualizarColorVersionDto">) { return ejecutar(pedidoId, () => api.actualizarColorVersion(id, body)); }
export async function actionQuitarColor(pedidoId: string, id: string) { return ejecutar(pedidoId, () => api.quitarColor(id)); }
