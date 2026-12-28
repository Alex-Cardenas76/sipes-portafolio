import type { Confirmacion } from "../api/confirmaciones.api";

export const ETIQUETA_CANAL_ACEPTACION: Record<NonNullable<Confirmacion["canalAceptacion"]>, string> = {
  WHATSAPP: "WhatsApp",
  LLAMADA: "Llamada",
  PRESENCIAL: "Presencial",
  OTRO: "Otro",
};

export const ETIQUETA_ESTADO_DOCUMENTO: Record<Confirmacion["estado"], string> = {
  BORRADOR: "Borrador",
  GENERADA: "Generada",
  ENVIADA: "Enviada",
  FIRMADA: "Aceptada",
  RECHAZADA: "Rechazada",
  REEMPLAZADA: "Reemplazada",
  ANULADA: "Anulada",
};

export function aceptanteDe(confirmacion: Confirmacion): string {
  if (!confirmacion.firmadoPorNombre) return "—";
  return confirmacion.firmadoPorDni ? `${confirmacion.firmadoPorNombre} · DNI ${confirmacion.firmadoPorDni}` : confirmacion.firmadoPorNombre;
}

export function canalDe(confirmacion: Confirmacion): string {
  if (confirmacion.canalAceptacion) return ETIQUETA_CANAL_ACEPTACION[confirmacion.canalAceptacion];
  return confirmacion.canalFirma === "CAPTURA" ? "Captura" : "—";
}

export function fechaCorta(valor: string | null | undefined): string {
  if (!valor) return "—";
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? new Date(`${valor}T12:00:00`) : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "—" : fecha.toLocaleDateString("es-PE", { timeZone: "America/Lima" });
}
