"use server";

import { revalidatePath } from "next/cache";
import { apiPatch, apiPost, apiPut, SipesApiError } from "@/lib/api/http";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import type { Esquema } from "@/types/api";

export type DatosEntregaInput = Esquema<"GuardarDatosEntregaDto">;
export type EntregaRegaloInput = Esquema<"RegistrarEntregaRegaloDto">;

function path(pedidoId: string) {
  return `/api/pedidos/${encodeURIComponent(pedidoId)}/entrega`;
}

function validarDatosEntrega(datos: DatosEntregaInput): string | null {
  if (datos.modalidad === "RECOJO_EN_LOCAL") {
    if (!datos.nombreCompleto?.trim() || !/^\d{8}$/.test(datos.dni ?? "")) return "Indica el nombre y DNI de 8 dígitos de la persona autorizada.";
    if (datos.celular && !/^\d+$/.test(datos.celular)) return "El celular solo debe contener dígitos.";
    if (datos.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) return "Ingresa un correo válido.";
    return null;
  }

  const camposObligatorios = [
    ["nombreCompleto", datos.nombreCompleto],
    ["dni", datos.dni],
    ["celular", datos.celular],
    ["departamento", datos.departamento],
    ["provincia", datos.provincia],
    ["distrito", datos.distrito],
    ["agencia", datos.agencia],
  ] as const;
  const faltaCampo = camposObligatorios.some(([, valor]) => !valor?.trim());
  if (faltaCampo) return "Completa nombre, DNI, celular, departamento, provincia, distrito y medio de envío.";
  if (!/^\d{8}$/.test(datos.dni ?? "")) return "El DNI debe tener exactamente 8 dígitos.";
  if (!/^\d+$/.test(datos.celular ?? "")) return "El celular solo debe contener dígitos.";
  if (datos.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) return "Ingresa un correo válido.";
  return null;
}

function normalizarDatosEntrega(datos: DatosEntregaInput): DatosEntregaInput {
  if (datos.modalidad === "RECOJO_EN_LOCAL") {
    return {
      modalidad: datos.modalidad,
      nombreCompleto: datos.nombreCompleto?.trim(),
      dni: datos.dni?.trim(),
      celular: datos.celular?.trim() || undefined,
      correo: datos.correo?.trim() || undefined,
      motivoCambio: datos.motivoCambio?.trim() || undefined,
      codigoRecojo: datos.codigoRecojo?.trim() || undefined,
    };
  }
  return {
    modalidad: datos.modalidad,
    correccionCoordinada: datos.correccionCoordinada || undefined,
    motivoCambio: datos.motivoCambio?.trim() || undefined,
    nombreCompleto: datos.nombreCompleto?.trim(),
    dni: datos.dni?.trim(),
    celular: datos.celular?.trim(),
    ciudad: datos.ciudad?.trim(),
    departamento: datos.departamento?.trim(),
    provincia: datos.provincia?.trim(),
    agenciaDestino: datos.agenciaDestino?.trim() || undefined,
    distrito: datos.distrito?.trim() || undefined,
    agencia: datos.agencia?.trim(),
    direccion: datos.direccion?.trim() || undefined,
    referencia: datos.referencia?.trim() || undefined,
    codigoRecojo: datos.codigoRecojo?.trim() || undefined,
    correo: datos.correo?.trim() || undefined,
  };
}

function actualizar(pedidoId: string) {
  revalidatePath(`/pedidos/${encodeURIComponent(pedidoId)}/entrega`);
  revalidatePath(`/pedidos/${encodeURIComponent(pedidoId)}`);
}

export async function actionGuardarEntrega(
  pedidoId: string,
  datos: DatosEntregaInput,
): Promise<ResultadoAccion> {
  const errorValidacion = validarDatosEntrega(datos);
  if (errorValidacion) return { ok: false, error: errorValidacion };

  try {
    await apiPut(path(pedidoId), normalizarDatosEntrega(datos));
    actualizar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudieron guardar los datos de entrega.");
  }
}

export async function actionRegistrarAgencia(pedidoId: string, datos: { numeroGuia?: string; costoEnvio?: number; pagoEnvio?: "DESTINATARIO" | "SUBLITEX" | "PAGADO"; confirmadoAgencia?: boolean }, actualizacion = false): Promise<ResultadoAccion> {
  if (datos.costoEnvio === undefined || !Number.isFinite(datos.costoEnvio) || datos.costoEnvio < 0) return { ok: false, error: "Ingresa el costo de envío; utiliza 0 si no tiene costo." };
  if (datos.pagoEnvio !== "DESTINATARIO" && datos.pagoEnvio !== "SUBLITEX") return { ok: false, error: "Selecciona quién paga el envío." };
  if (!actualizacion && !datos.confirmadoAgencia) return { ok: false, error: "Confirma que entregaste el paquete a la agencia." };
  try {
    if (actualizacion) await apiPatch(`${path(pedidoId)}/agencia`, datos);
    else await apiPost(`${path(pedidoId)}/agencia`, datos);
    actualizar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar la entrega a la agencia.");
  }
}

export async function actionEntregarPedido(pedidoId: string, dniVerificado?: string): Promise<ResultadoAccion> {
  try {
    await apiPost(`/api/pedidos/${encodeURIComponent(pedidoId)}/entregar`, dniVerificado ? { dniVerificado } : {});
    actualizar(pedidoId);
    return { ok: true };
  } catch (error) {
    if (error instanceof SipesApiError) return { ok: false, error: error.message, sesionExpirada: error.esSesionExpirada || undefined };
    return { ok: false, error: "No se pudo confirmar la entrega del pedido." };
  }
}

export async function actionRegistrarEntregaRegalo(pedidoId: string, datos: EntregaRegaloInput): Promise<ResultadoAccion> {
  try {
    await apiPut(`${path(pedidoId)}/regalo`, { ...datos, observaciones: datos.observaciones?.trim() || undefined });
    actualizar(pedidoId);
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo registrar la entrega del regalo.");
  }
}
