"use server";

import { revalidatePath } from "next/cache";
import { crearTipoProducto, crearValorAtributo } from "../api/catalogos.api";
import { SipesApiError } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import * as api from "../api/catalogos.api";

export interface TipoProductoForm {
  codigo: string;
  nombre: string;
  camisetas: number;
  shorts: number;
  medias: number;
  faldas: number;
  orden?: number;
}

export interface TelaForm {
  atributoId: string;
  codigo: string;
  etiqueta: string;
  orden?: number;
}

export async function actionCrearTipoProducto(data: TipoProductoForm): Promise<{ ok: boolean; error?: string }> {
  const codigo = data.codigo.trim().toUpperCase();
  const nombre = data.nombre.trim();

  if (!codigo) {
    return { ok: false, error: "El código de la prenda es obligatorio." };
  }
  if (!nombre) {
    return { ok: false, error: "El nombre descriptivo de la prenda es obligatorio." };
  }

  const camisetas = Math.max(0, Math.floor(Number(data.camisetas) || 0));
  const shorts = Math.max(0, Math.floor(Number(data.shorts) || 0));
  const medias = Math.max(0, Math.floor(Number(data.medias) || 0));
  const faldas = Math.max(0, Math.floor(Number(data.faldas) || 0));
  const orden = Math.max(0, Math.floor(Number(data.orden) || 0));

  if (camisetas === 0 && shorts === 0 && medias === 0 && faldas === 0) {
    return {
      ok: false,
      error: "Debe especificar al menos una pieza física.",
    };
  }

  try {
    await crearTipoProducto({
      codigo,
      nombre,
      camisetas,
      shorts,
      medias,
      faldas,
      orden,
    });
    revalidatePath("/catalogos");
    return { ok: true };
  } catch (error) {
    if (error instanceof SipesApiError) {
      if (error.status === 404 || error.status === 405) {
        return {
          ok: false,
          error:
            "El endpoint backend para creación dinámica de productos aún no está expuesto en esta versión. (Contactar al equipo de backend para habilitar POST /api/catalogos/tipos-producto).",
        };
      }
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Error inesperado al crear el tipo de prenda.",
    };
  }
}

export async function actionCrearTela(data: TelaForm): Promise<{ ok: boolean; error?: string }> {
  const atributoId = data.atributoId.trim();
  const codigo = data.codigo.trim().toUpperCase();
  const etiqueta = data.etiqueta.trim();

  if (!atributoId) {
    return { ok: false, error: "El identificador del atributo de tela es obligatorio." };
  }
  if (!codigo) {
    return { ok: false, error: "El código técnico de la tela es obligatorio." };
  }
  if (!etiqueta) {
    return { ok: false, error: "El nombre comercial de la tela es obligatorio." };
  }

  try {
    await crearValorAtributo(atributoId, {
      atributoId,
      codigo,
      etiqueta,
      orden: Math.max(0, Math.floor(Number(data.orden) || 0)),
    });
    revalidatePath("/catalogos");
    return { ok: true };
  } catch (error) {
    if (error instanceof SipesApiError) {
      if (error.status === 404 || error.status === 405) {
        return {
          ok: false,
          error:
            "El endpoint backend para creación dinámica de valores de atributos aún no está expuesto en esta versión. (Contactar al equipo de backend para habilitar POST /api/catalogos/atributos/:id/valores).",
        };
      }
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Error inesperado al registrar la nueva tela.",
    };
  }
}

async function guardarCatalogo<T>(operacion: () => Promise<T>): Promise<{ ok: boolean; data?: T; error?: string }> {
  try {
    const data = await operacion();
    revalidatePath("/administracion/catalogos");
    revalidatePath("/catalogos");
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: error instanceof SipesApiError ? error.message : "No se pudo guardar el catálogo." };
  }
}
export async function actionActualizarTipoProducto(id: string, data: Esquema<"UpdateTipoProductoDto">) {
  return guardarCatalogo(() => api.actualizarTipoProducto(id, data));
}
export async function actionCrearTalla(data: Esquema<"CreateTallaDto">) {
  return guardarCatalogo(() => api.crearTalla(data));
}
export async function actionActualizarTalla(id: string, data: Esquema<"UpdateTallaDto">) {
  return guardarCatalogo(() => api.actualizarTalla(id, data));
}
export async function actionCrearAtributo(data: Esquema<"CreateAtributoDto">) {
  return guardarCatalogo(() => api.crearAtributo(data));
}
export async function actionActualizarAtributo(id: string, data: Esquema<"UpdateAtributoDto">) {
  return guardarCatalogo(() => api.actualizarAtributo(id, data));
}
export async function actionActualizarValorAtributo(id: string, data: Esquema<"UpdateValorAtributoDto">) {
  return guardarCatalogo(() => api.actualizarValorAtributo(id, data));
}
export async function actionCrearUbicacion(data: Esquema<"CreateUbicacionDto">) {
  return guardarCatalogo(() => api.crearUbicacion(data));
}
export async function actionActualizarUbicacion(id: string, data: Esquema<"UpdateUbicacionDto">) {
  return guardarCatalogo(() => api.actualizarUbicacion(id, data));
}
export async function actionHabilitarUbicacionProducto(ubicacionId: string, productoId: string) {
  return guardarCatalogo(() => api.habilitarUbicacionProducto(ubicacionId, productoId));
}
export async function actionRetirarUbicacionProducto(ubicacionId: string, productoId: string) {
  return guardarCatalogo(() => api.retirarUbicacionProducto(ubicacionId, productoId));
}
