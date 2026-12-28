import { apiGet, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type DocumentoFuente = Esquema<"DocumentoFuenteRespuesta">;
export type DescargaDocumento = Esquema<"DescargaDocumentoFuenteRespuesta">;

const base = (pedidoId: string) => `/api/pedidos/${encodeURIComponent(pedidoId)}/documentos-fuente`;

export function getDocumentosFuente(pedidoId: string) {
  return apiGet<DocumentoFuente[]>(base(pedidoId));
}

export function subirDocumentoFuente(pedidoId: string, archivo: File) {
  const formData = new FormData();
  formData.append("archivo", archivo);
  return apiPost<DocumentoFuente>(base(pedidoId), formData);
}

export function getDescargaDocumento(pedidoId: string, documentoId: string) {
  return apiGet<DescargaDocumento>(`${base(pedidoId)}/${encodeURIComponent(documentoId)}/descarga`);
}
