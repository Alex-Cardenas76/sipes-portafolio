"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import * as api from "../api/produccion.api";

async function ejecutar(pedidoId: string, operacion: () => Promise<api.ProduccionPedido>): Promise<ResultadoAccion<api.ProduccionPedido>> {
  try {
    const data = await operacion();
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    revalidatePath("/produccion");
    return { ok: true, data };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar la producción.");
  }
}

export async function actionIniciarProduccion(pedidoId: string) {
  return ejecutar(pedidoId, () => api.iniciarProduccion(pedidoId));
}

export async function actionFinalizarProduccion(pedidoId: string) {
  return ejecutar(pedidoId, () => api.finalizarProduccion(pedidoId));
}

export async function actionComprobarDistribuciones(pedidoId: string): Promise<ResultadoAccion<number>> {
  try {
    const distribuciones = await api.getNestingsPedido(pedidoId);
    return { ok: true, data: distribuciones.length };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron consultar las distribuciones.");
  }
}
