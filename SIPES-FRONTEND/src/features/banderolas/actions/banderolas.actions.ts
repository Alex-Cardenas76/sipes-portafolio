"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import { getReferenciaBanderola, guardarBanderola, type BanderolasPedido, type EnlaceReferencia } from "../api/banderolas.api";

export async function actionGuardarBanderola(pedidoId: string, numero: number, datos: FormData): Promise<ResultadoAccion<BanderolasPedido>> {
  try {
    const banderolas = await guardarBanderola(pedidoId, numero, datos);
    revalidatePath(`/pedidos/${pedidoId}/datos`);
    revalidatePath(`/pedidos/${pedidoId}/preparacion`);
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    return { ok: true, data: banderolas };
  } catch (error) {
    return resultadoDeError(error, "No se pudo guardar la banderola.");
  }
}

export async function actionReferenciaBanderola(pedidoId: string, numero: number): Promise<ResultadoAccion<EnlaceReferencia>> {
  try {
    return { ok: true, data: await getReferenciaBanderola(pedidoId, numero) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo obtener la referencia de la banderola.");
  }
}
