"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import { cerrarBloque, reabrirBloque, type TipoBloqueEditable } from "./api";

/** Cierra Lista o Diseño. Recepción o administrador; Lista también la cierra el cliente desde su enlace. */
export async function actionCerrarBloque(
  pedidoId: string,
  tipo: TipoBloqueEditable,
  motivo?: string,
): Promise<ResultadoAccion> {
  try {
    await cerrarBloque(pedidoId, tipo, motivo?.trim() || undefined);
    // Un cierre cambia el estado de varias etapas del pedido: se refresca todo lo que cuelga de él.
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    revalidatePath("/pedidos");
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo cerrar el bloque.");
  }
}

/** Reabre Lista o Diseño. El motivo es obligatorio; reabrir reemplaza la proforma activa y puede invalidar la preparación. */
export async function actionReabrirBloque(
  pedidoId: string,
  tipo: TipoBloqueEditable,
  motivoReapertura: string,
): Promise<ResultadoAccion> {
  const motivo = motivoReapertura.trim();
  if (!motivo) return { ok: false, error: "Escribe el motivo de la reapertura." };

  try {
    await reabrirBloque(pedidoId, tipo, motivo);
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    revalidatePath("/pedidos");
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo reabrir el bloque.");
  }
}
