import { apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type Costos = Esquema<"CostosPedidoRespuesta">;
export type ItemCostos = Esquema<"CostosItemRespuesta">;
export type CalcularCostos = Esquema<"CalcularCostosDto">;
export type DefinirAdelantoCostos = Esquema<"DefinirAdelantoCostosDto">;
export type AgregarAjusteCostos = Esquema<"AgregarAjusteCostosDto">;
export type EditarItemCostos = Esquema<"EditarItemCostosDto">;
export type MotivoCostos = Esquema<"MotivoCostosDto">;
export type ConfirmarCostos = Esquema<"ConfirmarCostosDto">;

const idSeguro = (id: string) => encodeURIComponent(id);

export function getHistorialCostos(pedidoId: string): Promise<Costos[]> {
  return apiGet<Costos[]>(`/api/pedidos/${idSeguro(pedidoId)}/costos`);
}

export function calcularCostos(pedidoId: string, datos: CalcularCostos): Promise<Costos> {
  return apiPost<Costos>(`/api/pedidos/${idSeguro(pedidoId)}/costos/calcular`, datos);
}

export function definirAdelantoCostos(costosId: string, datos: DefinirAdelantoCostos): Promise<Costos> {
  return apiPatch<Costos>(`/api/costos/${idSeguro(costosId)}/adelanto`, datos);
}

export function agregarAjusteCostos(costosId: string, datos: AgregarAjusteCostos): Promise<Costos> {
  return apiPost<Costos>(`/api/costos/${idSeguro(costosId)}/items`, datos);
}

export function editarItemCostos(costosId: string, itemId: string, datos: EditarItemCostos): Promise<Costos> {
  return apiPatch<Costos>(`/api/costos/${idSeguro(costosId)}/items/${idSeguro(itemId)}`, datos);
}

export function mantenerItemCostos(costosId: string, itemId: string): Promise<Costos> {
  return apiPost<Costos>(`/api/costos/${idSeguro(costosId)}/items/${idSeguro(itemId)}/mantener`);
}

export function quitarItemCostos(costosId: string, itemId: string, datos: MotivoCostos): Promise<Costos> {
  return apiPost<Costos>(`/api/costos/${idSeguro(costosId)}/items/${idSeguro(itemId)}/quitar`, datos);
}

export function confirmarCostos(costosId: string, datos: ConfirmarCostos): Promise<Costos> {
  return apiPost<Costos>(`/api/costos/${idSeguro(costosId)}/confirmar`, datos);
}
