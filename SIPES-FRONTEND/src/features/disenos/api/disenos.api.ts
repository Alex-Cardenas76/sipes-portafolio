import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type Diseno = Esquema<"DisenoRespuesta">;
export type VersionDiseno = Esquema<"VersionDisenoRespuesta">;
export type ColorPedido = Esquema<"ColorPedidoRespuesta">;
export type DiagnosticoCierre = Esquema<"DiagnosticoCierreDisenoRespuesta">;
export type NuevoDiseno = Omit<Esquema<"CrearDisenoDto">, "tipoJugador"> & { tipoJugador: "JUGADOR" | "ARQUERO" };

export const getDisenos = (pedidoId: string) => apiGet<Diseno[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/disenos`);
export const getDiseno = (id: string) => apiGet<Diseno>(`/api/disenos/${encodeURIComponent(id)}`);
export const crearDiseno = (pedidoId: string, body: NuevoDiseno) => apiPost<Diseno>(`/api/pedidos/${encodeURIComponent(pedidoId)}/disenos`, body as unknown as Esquema<"CrearDisenoDto">);
export const actualizarDiseno = (id: string, body: Esquema<"ActualizarDisenoDto">) => apiPatch<Diseno>(`/api/disenos/${encodeURIComponent(id)}`, body);
export const actualizarProductos = (id: string, tipoProductoIds: string[]) => apiPatch<Diseno>(`/api/disenos/${encodeURIComponent(id)}/productos`, { tipoProductoIds });
export const eliminarDiseno = (id: string) => apiDelete<void>(`/api/disenos/${encodeURIComponent(id)}`);
export const guardarConfiguracion = (id: string, valores: Esquema<"ValorConfiguracionDto">[]) => apiPatch<Diseno>(`/api/disenos/${encodeURIComponent(id)}/configuracion`, { valores });
export const crearVersion = (id: string, imagen: File) => { const f = new FormData(); f.append("imagen", imagen); return apiPost<VersionDiseno>(`/api/disenos/${encodeURIComponent(id)}/versiones`, f); };
export const reemplazarImagen = (id: string, imagen: File) => { const f = new FormData(); f.append("imagen", imagen); return apiPatch<VersionDiseno>(`/api/disenos/versiones/${encodeURIComponent(id)}/imagen`, f); };
export const imagenVersion = (id: string) => apiGet<Esquema<"EnlaceImagenDisenoRespuesta">>(`/api/disenos/versiones/${encodeURIComponent(id)}/imagen`);
export const cambiarEstadoVersion = (id: string, estado: "proponer" | "aprobar") => apiPatch<Diseno | VersionDiseno>(`/api/disenos/versiones/${encodeURIComponent(id)}/${estado}`, {});
export const rechazarVersion = (id: string, motivo: string) => apiPatch<VersionDiseno>(`/api/disenos/versiones/${encodeURIComponent(id)}/rechazar`, { motivo });
export const getColoresPedido = (pedidoId: string) => apiGet<ColorPedido[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/colores`);
export const crearColorPedido = (pedidoId: string, body: Esquema<"CrearColorPedidoDto">) => apiPost<ColorPedido>(`/api/pedidos/${encodeURIComponent(pedidoId)}/colores`, body);
export const actualizarColorPedido = (id: string, body: Esquema<"ActualizarColorPedidoDto">) => apiPatch<ColorPedido>(`/api/colores/${encodeURIComponent(id)}`, body);
export const eliminarColorPedido = (id: string) => apiDelete<{ id: string; eliminado: boolean }>(`/api/colores/${encodeURIComponent(id)}`);
export const vincularColor = (versionId: string, body: Esquema<"VincularColorVersionDto">) => apiPost<Esquema<"ColorVersionDisenoRespuesta">>(`/api/disenos/versiones/${encodeURIComponent(versionId)}/colores`, body);
export const actualizarColorVersion = (id: string, body: Esquema<"ActualizarColorVersionDto">) => apiPatch<Esquema<"ColorVersionDisenoRespuesta">>(`/api/disenos/versiones/colores/${encodeURIComponent(id)}`, body);
export const quitarColor = (id: string) => apiDelete(`/api/disenos/versiones/colores/${encodeURIComponent(id)}`);
export const getDiagnostico = (pedidoId: string) => apiGet<DiagnosticoCierre>(`/api/pedidos/${encodeURIComponent(pedidoId)}/diagnostico-cierre-diseno`);
