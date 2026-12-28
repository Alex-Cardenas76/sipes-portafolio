import type { Esquema } from "@/types/api";

export type Cliente = Esquema<"ClienteRespuesta">;
export type ClienteDetalle = Esquema<"ClienteDetalleRespuesta">;
export type ContactoCliente = Esquema<"ContactoRespuesta">;

export type TipoCliente = Cliente["tipo"];
export type TipoDocumentoCliente = Cliente["tipoDocumento"];
