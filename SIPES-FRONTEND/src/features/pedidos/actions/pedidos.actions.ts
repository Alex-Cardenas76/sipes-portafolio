"use server";

import { revalidatePath } from "next/cache";
import { apiPatch, apiPost, SipesApiError } from "@/lib/api/http";
import type { EstadoPedido } from "@/types/pedido";

export interface ActualizarEstadoResult {
  ok: boolean;
  error?: string;
}

export async function actionActualizarEstadoPedido(
  pedidoId: string,
  nuevoEstado: EstadoPedido,
  motivo?: string
): Promise<ActualizarEstadoResult> {
  try {
    if (nuevoEstado === "CANCELADO") {
      // PATCH /estado no admite CANCELADO: se cancela con su propia ruta, que exige un motivo de al menos 5 caracteres.
      await apiPost(`/api/pedidos/${encodeURIComponent(pedidoId)}/cancelar`, { motivo: motivo?.trim() ?? "" });
    } else {
      // El cuerpo solo admite `estado`; cualquier campo extra se rechaza con 400.
      await apiPatch(`/api/pedidos/${encodeURIComponent(pedidoId)}/estado`, { estado: nuevoEstado });
    }

    revalidatePath(`/pedidos/${pedidoId}`);
    revalidatePath(`/pedidos/${pedidoId}`, "layout");
    revalidatePath(`/pedidos/${pedidoId}/datos`);
    revalidatePath("/pedidos");
    return { ok: true };
  } catch (error) {
    if (error instanceof SipesApiError) return { ok: false, error: error.message };
    return { ok: false, error: "No se pudo actualizar el estado del pedido." };
  }
}

export interface UpdatePedidoCabeceraParams {
  contactoClienteId?: string | null;
  fechaCompromiso?: string;
  responsableInternoId?: string;
  observaciones?: string;
  codigoLegado?: string;
  nombreProyecto?: string;
  deporte?: string;
  vendedorExterno?: string;
  disenadorId?: string | null;
  coDisenadorId?: string | null;
  indicacionesCliente?: string;
}

export async function actionActualizarCabeceraPedido(
  pedidoId: string,
  data: UpdatePedidoCabeceraParams
): Promise<{ ok: boolean; error?: string }> {
  try {
    let fechaCompromisoISO: string | undefined;
    if (data.fechaCompromiso) {
      const d = new Date(data.fechaCompromiso);
      if (isNaN(d.getTime())) return { ok: false, error: "Fecha de compromiso inválida." };
      fechaCompromisoISO = d.toISOString();
    }

    await apiPatch(`/api/pedidos/${encodeURIComponent(pedidoId)}`, {
      contactoClienteId: data.contactoClienteId,
      fechaCompromiso: fechaCompromisoISO,
      responsableInternoId: data.responsableInternoId,
      observaciones: data.observaciones?.trim() ?? "",
      codigoLegado: data.codigoLegado?.trim() ?? "",
      nombreProyecto: data.nombreProyecto?.trim() ?? "",
      deporte: data.deporte?.trim() ?? "",
      vendedorExterno: data.vendedorExterno?.trim() ?? "",
      disenadorId: data.disenadorId,
      coDisenadorId: data.coDisenadorId,
      indicacionesCliente: data.indicacionesCliente?.trim(),
    });

    revalidatePath(`/pedidos/${pedidoId}`);
    revalidatePath("/pedidos");
    return { ok: true };
  } catch (error) {
    if (error instanceof SipesApiError) return { ok: false, error: error.message };
    return { ok: false, error: "No se pudo actualizar la información del pedido." };
  }
}

export interface CreatePedidoParams {
  clienteId: string;
  contactoClienteId?: string;
  responsableInternoId?: string;
  fechaCompromiso?: string;
  observaciones?: string;
  fechaPedido?: string;
  codigoLegado?: string;
  nombreProyecto?: string;
  deporte?: string;
  vendedorExterno?: string;
  disenadorId?: string;
  coDisenadorId?: string;
  indicacionesCliente?: string;
}

export async function actionCrearPedido(
  data: CreatePedidoParams
): Promise<{ ok: boolean; error?: string; erroresPorCampo?: Record<string, string>; pedido?: { id: string; codigo: string } }> {
  if (!data.clienteId) return { ok: false, error: "Debes seleccionar un cliente." };

  try {
    const res = await apiPost<{ id: string; codigo: string }>("/api/pedidos", {
      clienteId: data.clienteId,
      contactoClienteId: data.contactoClienteId || undefined,
      responsableInternoId: data.responsableInternoId?.trim() || undefined,
      fechaCompromiso: data.fechaCompromiso || undefined,
      observaciones: data.observaciones?.trim() || undefined,
      fechaPedido: data.fechaPedido || undefined,
      codigoLegado: data.codigoLegado?.trim() || undefined,
      nombreProyecto: data.nombreProyecto?.trim() || undefined,
      deporte: data.deporte?.trim() || undefined,
      vendedorExterno: data.vendedorExterno?.trim() || undefined,
      disenadorId: data.disenadorId || undefined,
      coDisenadorId: data.coDisenadorId || undefined,
      indicacionesCliente: data.indicacionesCliente?.trim() || undefined,
    });

    revalidatePath("/pedidos");
    return { ok: true, pedido: res };
  } catch (error) {
    if (error instanceof SipesApiError) {
      const erroresPorCampo: Record<string, string> = {};
      for (const mensaje of error.messages) {
        const match = mensaje.match(/^([a-zA-Z]+)[\s:]/);
        if (match?.[1]) erroresPorCampo[match[1]] = mensaje;
      }
      return { ok: false, error: error.message, erroresPorCampo };
    }
    return { ok: false, error: "No se pudo crear el pedido en el backend." };
  }
}
