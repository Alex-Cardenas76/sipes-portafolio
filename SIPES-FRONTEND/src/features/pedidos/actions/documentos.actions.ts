"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import { getDescargaDocumento, subirDocumentoFuente } from "../api/documentos.api";

const TAMANO_MAXIMO_BYTES = 20 * 1024 * 1024;

export async function actionSubirDocumentoFuente(pedidoId: string, formData: FormData): Promise<ResultadoAccion> {
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { ok: false, error: "Selecciona un archivo." };
  }
  if (archivo.size > TAMANO_MAXIMO_BYTES) {
    return { ok: false, error: "El archivo supera el máximo de 20 MB." };
  }

  try {
    await subirDocumentoFuente(pedidoId, archivo);
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo subir el documento.");
  }
}

export async function actionObtenerUrlDocumento(
  pedidoId: string,
  documentoId: string,
): Promise<ResultadoAccion<string>> {
  try {
    const descarga = await getDescargaDocumento(pedidoId, documentoId);
    return { ok: true, data: descarga.url };
  } catch (error) {
    return resultadoDeError<string>(error, "No se pudo obtener el documento.");
  }
}
