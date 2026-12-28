"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import {
  anularPago,
  anularProforma,
  crearProforma,
  emitirProforma,
  enviarProforma,
  getComprobantePago,
  getPdfProforma,
  rechazarProforma,
  registrarPago,
  type AnularPago,
  type CrearDocumento,
  type EnlaceArchivoComercial,
  type MotivoProforma,
  type PagoConResumen,
  type Proforma,
  type RegistrarPago,
} from "../api/comercial.api";

function actualizarRutas(pedidoId: string, proformaId?: string) {
  revalidatePath(`/pedidos/${pedidoId}`);
  revalidatePath(`/pedidos/${pedidoId}`, "layout");
  revalidatePath(`/pedidos/${pedidoId}/comercial`);
  if (proformaId) {
    revalidatePath(`/pedidos/${pedidoId}/comercial/proformas/${proformaId}`);
  }
}

export async function actionCrearProforma(
  pedidoId: string,
  datos: CrearDocumento,
): Promise<ResultadoAccion<Proforma>> {
  try {
    const proforma = await crearProforma(pedidoId, datos);
    actualizarRutas(pedidoId, proforma.id);
    return { ok: true, data: proforma };
  } catch (error) {
    return resultadoDeError(error, "No se pudo crear la proforma.");
  }
}

export async function actionEmitirProforma(
  pedidoId: string,
  proformaId: string,
  datos: FormData,
): Promise<ResultadoAccion<Proforma>> {
  try {
    const proforma = await emitirProforma(proformaId, datos);
    actualizarRutas(pedidoId, proformaId);
    return { ok: true, data: proforma };
  } catch (error) {
    return resultadoDeError(error, "No se pudo emitir la proforma.");
  }
}

export async function actionEnviarProforma(
  pedidoId: string,
  proformaId: string,
): Promise<ResultadoAccion<Proforma>> {
  try {
    const proforma = await enviarProforma(proformaId);
    actualizarRutas(pedidoId, proformaId);
    return { ok: true, data: proforma };
  } catch (error) {
    return resultadoDeError(error, "No se pudo marcar la proforma como enviada.");
  }
}

export async function actionRechazarProforma(
  pedidoId: string,
  proformaId: string,
  datos: MotivoProforma,
): Promise<ResultadoAccion<Proforma>> {
  try {
    const proforma = await rechazarProforma(proformaId, datos);
    actualizarRutas(pedidoId, proformaId);
    return { ok: true, data: proforma };
  } catch (error) {
    return resultadoDeError(error, "No se pudo rechazar la proforma.");
  }
}

export async function actionAnularProforma(
  pedidoId: string,
  proformaId: string,
  datos: MotivoProforma,
): Promise<ResultadoAccion<Proforma>> {
  try {
    const proforma = await anularProforma(proformaId, datos);
    actualizarRutas(pedidoId, proformaId);
    return { ok: true, data: proforma };
  } catch (error) {
    return resultadoDeError(error, "No se pudo anular la proforma.");
  }
}

export async function actionObtenerPdfProforma(
  proformaId: string,
  firmada = false,
): Promise<ResultadoAccion<EnlaceArchivoComercial>> {
  try {
    return { ok: true, data: await getPdfProforma(proformaId, firmada) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo obtener el PDF de la proforma.");
  }
}

export async function actionRegistrarPago(
  pedidoId: string,
  datos: RegistrarPago | FormData,
): Promise<ResultadoAccion<PagoConResumen>> {
  try {
    const resultado = await registrarPago(pedidoId, datos);
    actualizarRutas(pedidoId, resultado.pago.proformaId);
    return { ok: true, data: resultado };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar el pago.");
  }
}

export async function actionAnularPago(
  pedidoId: string,
  pagoId: string,
  datos: AnularPago,
): Promise<ResultadoAccion<PagoConResumen>> {
  try {
    const resultado = await anularPago(pedidoId, pagoId, datos);
    actualizarRutas(pedidoId, resultado.pago.proformaId);
    return { ok: true, data: resultado };
  } catch (error) {
    return resultadoDeError(error, "No se pudo anular el pago.");
  }
}

export async function actionObtenerComprobantePago(
  pedidoId: string,
  pagoId: string,
): Promise<ResultadoAccion<EnlaceArchivoComercial>> {
  try {
    return { ok: true, data: await getComprobantePago(pedidoId, pagoId) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo obtener el comprobante.");
  }
}
