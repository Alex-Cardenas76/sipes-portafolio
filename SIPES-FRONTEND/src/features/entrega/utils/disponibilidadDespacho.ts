import type { DatosEntrega } from "../api/entrega.api";

export function datosEntregaCompletos(entrega: DatosEntrega | null): boolean {
  if (!entrega?.nombreCompleto?.trim() || !/^\d{8}$/.test(entrega.dni?.trim() ?? "")) return false;
  if (entrega.modalidad === "RECOJO_EN_LOCAL") return true;
  return Boolean(entrega.celular?.trim() && entrega.departamento?.trim() && entrega.provincia?.trim() && entrega.distrito?.trim() && entrega.agencia?.trim());
}

export function listoParaDespacho(entrega: DatosEntrega | null, comercialCerrado: boolean | null): boolean {
  return datosEntregaCompletos(entrega) && (entrega?.modalidad === "RECOJO_EN_LOCAL" || comercialCerrado === true);
}
