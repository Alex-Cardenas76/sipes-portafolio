"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import { definirRegalos, type DefinirRegalos, type RegalosPedido } from "../api/regalos.api";

export async function actionDefinirRegalos(pedidoId: string, datos: DefinirRegalos): Promise<ResultadoAccion<RegalosPedido>> {
  try {
    const regalos = await definirRegalos(pedidoId, datos);
    revalidatePath(`/pedidos/${pedidoId}`);
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    revalidatePath(`/pedidos/${pedidoId}/datos`);
    revalidatePath(`/pedidos/${pedidoId}/lista`);
    revalidatePath(`/pedidos/${pedidoId}/entrega`);
    return { ok: true, data: regalos };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron guardar los regalos acordados.");
  }
}
