"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import {
  agregarAjusteCostos,
  calcularCostos,
  confirmarCostos,
  definirAdelantoCostos,
  editarItemCostos,
  mantenerItemCostos,
  quitarItemCostos,
  type AgregarAjusteCostos,
  type CalcularCostos,
  type ConfirmarCostos,
  type Costos,
  type DefinirAdelantoCostos,
  type EditarItemCostos,
  type MotivoCostos,
} from "../api/costos.api";

function actualizarRutas(pedidoId: string) {
  revalidatePath(`/pedidos/${pedidoId}`);
  revalidatePath(`/pedidos/${pedidoId}`, "layout");
  revalidatePath(`/pedidos/${pedidoId}/comercial`);
}

async function ejecutar(
  pedidoId: string,
  operacion: () => Promise<Costos>,
  mensajeError: string,
): Promise<ResultadoAccion<Costos>> {
  try {
    const costos = await operacion();
    actualizarRutas(pedidoId);
    return { ok: true, data: costos };
  } catch (error) {
    return resultadoDeError(error, mensajeError);
  }
}

export async function actionCalcularCostos(pedidoId: string, datos: CalcularCostos) {
  return ejecutar(pedidoId, () => calcularCostos(pedidoId, datos), "No se pudieron calcular los costos del pedido.");
}

export async function actionDefinirAdelantoCostos(pedidoId: string, costosId: string, datos: DefinirAdelantoCostos) {
  return ejecutar(pedidoId, () => definirAdelantoCostos(costosId, datos), "No se pudo cambiar el porcentaje de adelanto.");
}

export async function actionAgregarAjusteCostos(pedidoId: string, costosId: string, datos: AgregarAjusteCostos) {
  return ejecutar(pedidoId, () => agregarAjusteCostos(costosId, datos), "No se pudo agregar el ajuste.");
}

export async function actionEditarItemCostos(pedidoId: string, costosId: string, itemId: string, datos: EditarItemCostos) {
  return ejecutar(pedidoId, () => editarItemCostos(costosId, itemId, datos), "No se pudo editar el concepto.");
}

export async function actionMantenerItemCostos(pedidoId: string, costosId: string, itemId: string) {
  return ejecutar(pedidoId, () => mantenerItemCostos(costosId, itemId), "No se pudo mantener el ajuste.");
}

export async function actionQuitarItemCostos(pedidoId: string, costosId: string, itemId: string, datos: MotivoCostos) {
  return ejecutar(pedidoId, () => quitarItemCostos(costosId, itemId, datos), "No se pudo quitar el ajuste.");
}

export async function actionConfirmarCostos(pedidoId: string, costosId: string, datos: ConfirmarCostos) {
  return ejecutar(pedidoId, () => confirmarCostos(costosId, datos), "No se pudieron confirmar los costos.");
}
