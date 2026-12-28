import type { components } from "@/types/api-generado";

export type Bloque = components["schemas"]["BloqueRespuesta"];
export type VersionBloque = components["schemas"]["VersionBloqueRespuesta"];
export type ComparacionVersiones = components["schemas"]["ComparacionVersionesRespuesta"];
export type PendientesAcuse = components["schemas"]["PendientesAcuseRespuesta"];
export type SolicitudCambio = components["schemas"]["SolicitudCambioRespuesta"];
export type RegistroCambio = components["schemas"]["RegistroCambioRespuesta"];
export type TipoBloque = Bloque["tipo"];
export type AreaAcuse = components["schemas"]["AcusarReciboDto"]["area"];

export interface HistorialInicial {
  bloques: Bloque[];
  pendientes: PendientesAcuse | null;
  solicitudes: SolicitudCambio[];
  registros: RegistroCambio[];
  errores: string[];
}
