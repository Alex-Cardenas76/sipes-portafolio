import { apiGet, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type Proforma = Esquema<"ProformaRespuesta">;
export type ItemProforma = Esquema<"ProformaItemRespuesta">;
export type CrearDocumento = Esquema<"CrearDocumentoDto">;
export type MotivoProforma = Esquema<"MotivoProformaDto">;
export type ResumenComercial = Esquema<"ResumenComercialRespuesta">;
export type Pago = Esquema<"PagoRespuesta">;
export type RegistrarPago = Esquema<"RegistrarPagoDto">;
export type PagoConResumen = Esquema<"PagoConResumenRespuesta">;
export type AnularPago = Esquema<"AnularPagoDto">;
export type EnlaceArchivoComercial = Esquema<"EnlaceArchivoComercialRespuesta">;

const idSeguro = (id: string) => encodeURIComponent(id);

export function getResumenComercial(pedidoId: string): Promise<ResumenComercial> {
  return apiGet<ResumenComercial>(`/api/pedidos/${idSeguro(pedidoId)}/comercial`);
}

export function getProformas(pedidoId: string): Promise<Proforma[]> {
  return apiGet<Proforma[]>(`/api/pedidos/${idSeguro(pedidoId)}/proformas`);
}

export function getProforma(proformaId: string): Promise<Proforma> {
  return apiGet<Proforma>(`/api/proformas/${idSeguro(proformaId)}`);
}

export function crearProforma(pedidoId: string, datos: CrearDocumento): Promise<Proforma> {
  return apiPost<Proforma>(`/api/pedidos/${idSeguro(pedidoId)}/proformas`, datos);
}

export function emitirProforma(proformaId: string, datos: FormData): Promise<Proforma> {
  return apiPost<Proforma>(`/api/proformas/${idSeguro(proformaId)}/emitir`, datos);
}

export function enviarProforma(proformaId: string): Promise<Proforma> {
  return apiPost<Proforma>(`/api/proformas/${idSeguro(proformaId)}/enviar`);
}

export function rechazarProforma(
  proformaId: string,
  datos: MotivoProforma,
): Promise<Proforma> {
  return apiPost<Proforma>(`/api/proformas/${idSeguro(proformaId)}/rechazar`, datos);
}

export function anularProforma(
  proformaId: string,
  datos: MotivoProforma,
): Promise<Proforma> {
  return apiPost<Proforma>(`/api/proformas/${idSeguro(proformaId)}/anular`, datos);
}

export function getPdfProforma(
  proformaId: string,
  firmada = false,
): Promise<EnlaceArchivoComercial> {
  const consulta = firmada ? "?firmada=true" : "";
  return apiGet<EnlaceArchivoComercial>(
    `/api/proformas/${idSeguro(proformaId)}/pdf${consulta}`,
  );
}

export function getPagos(pedidoId: string): Promise<Pago[]> {
  return apiGet<Pago[]>(`/api/pedidos/${idSeguro(pedidoId)}/pagos`);
}

export function registrarPago(
  pedidoId: string,
  datos: RegistrarPago | FormData,
): Promise<PagoConResumen> {
  return apiPost<PagoConResumen>(`/api/pedidos/${idSeguro(pedidoId)}/pagos`, datos);
}

export function anularPago(
  pedidoId: string,
  pagoId: string,
  datos: AnularPago,
): Promise<PagoConResumen> {
  return apiPost<PagoConResumen>(
    `/api/pedidos/${idSeguro(pedidoId)}/pagos/${idSeguro(pagoId)}/anular`,
    datos,
  );
}

export function getComprobantePago(
  pedidoId: string,
  pagoId: string,
): Promise<EnlaceArchivoComercial> {
  return apiGet<EnlaceArchivoComercial>(
    `/api/pedidos/${idSeguro(pedidoId)}/pagos/${idSeguro(pagoId)}/comprobante`,
  );
}
