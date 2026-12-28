import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

/**
 * `GET /api/proformas/:id/documento`: todo lo que el PDF necesita, ya calculado por el backend.
 * Los importes y porcentajes llegan como texto ("30.00"), sin símbolo de moneda.
 */
export type DocumentoProforma = Esquema<"DocumentoProformaRespuesta">;
export type LineaDocumento = Esquema<"LineaDocumentoRespuesta">;

export function getDocumentoProforma(proformaId: string): Promise<DocumentoProforma> {
  return apiGet<DocumentoProforma>(`/api/proformas/${encodeURIComponent(proformaId)}/documento`);
}
