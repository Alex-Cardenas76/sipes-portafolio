"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import type { CrearDocumento, EnlaceArchivoComercial, MotivoProforma } from "../api/comercial.api";
import {
  anularConfirmacion,
  crearConfirmacion,
  emitirConfirmacion,
  firmarConfirmacion,
  getEnlaceImagenDiseno,
  getPdfConfirmacion,
  rechazarConfirmacion,
  type Confirmacion,
  type FirmarConfirmacion,
} from "../api/confirmaciones.api";

function actualizarRutas(pedidoId: string, confirmacionId?: string) {
  revalidatePath(`/pedidos/${pedidoId}`);
  revalidatePath(`/pedidos/${pedidoId}`, "layout");
  revalidatePath(`/pedidos/${pedidoId}/comercial`);
  if (confirmacionId) revalidatePath(`/pedidos/${pedidoId}/comercial/confirmaciones/${confirmacionId}`);
}

export async function actionCrearConfirmacion(pedidoId: string, datos: CrearDocumento): Promise<ResultadoAccion<Confirmacion>> {
  try {
    const confirmacion = await crearConfirmacion(pedidoId, datos);
    actualizarRutas(pedidoId, confirmacion.id);
    return { ok: true, data: confirmacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo generar la confirmación del pedido.");
  }
}

export async function actionEmitirConfirmacion(
  pedidoId: string,
  confirmacionId: string,
  datos: FormData,
): Promise<ResultadoAccion<Confirmacion>> {
  try {
    const confirmacion = await emitirConfirmacion(confirmacionId, datos);
    actualizarRutas(pedidoId, confirmacionId);
    return { ok: true, data: confirmacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo emitir la confirmación.");
  }
}

export async function actionFirmarConfirmacion(
  pedidoId: string,
  confirmacionId: string,
  datos: FirmarConfirmacion | FormData,
): Promise<ResultadoAccion<Confirmacion>> {
  try {
    const confirmacion = await firmarConfirmacion(confirmacionId, datos);
    actualizarRutas(pedidoId, confirmacionId);
    return { ok: true, data: confirmacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar la aceptación de la confirmación.");
  }
}

export async function actionRechazarConfirmacion(
  pedidoId: string,
  confirmacionId: string,
  datos: MotivoProforma,
): Promise<ResultadoAccion<Confirmacion>> {
  try {
    const confirmacion = await rechazarConfirmacion(confirmacionId, datos);
    actualizarRutas(pedidoId, confirmacionId);
    return { ok: true, data: confirmacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo rechazar la confirmación.");
  }
}

export async function actionAnularConfirmacion(
  pedidoId: string,
  confirmacionId: string,
  datos: MotivoProforma,
): Promise<ResultadoAccion<Confirmacion>> {
  try {
    const confirmacion = await anularConfirmacion(confirmacionId, datos);
    actualizarRutas(pedidoId, confirmacionId);
    return { ok: true, data: confirmacion };
  } catch (error) {
    return resultadoDeError(error, "No se pudo anular la confirmación.");
  }
}

const LIMITE_IMAGEN_BYTES = 8 * 1024 * 1024;

async function descargarImagenDiseno(versionId: string): Promise<string | null> {
  const limite = new Promise<null>((resolver) => setTimeout(() => resolver(null), 10_000));
  return Promise.race([pedirImagenDiseno(versionId), limite]);
}

async function pedirImagenDiseno(versionId: string): Promise<string | null> {
  try {
    const { url } = await getEnlaceImagenDiseno(versionId);
    const respuesta = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!respuesta.ok) return null;
    const tipo = respuesta.headers.get("content-type")?.split(";")[0].trim() ?? "";
    if (!tipo.startsWith("image/")) return null;
    const bytes = await respuesta.arrayBuffer();
    if (bytes.byteLength > LIMITE_IMAGEN_BYTES) return null;
    return `data:${tipo};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function actionImagenesDisenosConfirmacion(versionIds: string[]): Promise<Record<string, string | null>> {
  const unicos = [...new Set(versionIds)];
  const imagenes = await Promise.all(unicos.map((id) => descargarImagenDiseno(id)));
  return Object.fromEntries(unicos.map((id, indice) => [id, imagenes[indice]]));
}

export async function actionObtenerPdfConfirmacion(
  confirmacionId: string,
  firmada = false,
): Promise<ResultadoAccion<EnlaceArchivoComercial>> {
  try {
    return { ok: true, data: await getPdfConfirmacion(confirmacionId, firmada) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo obtener el PDF de la confirmación.");
  }
}
