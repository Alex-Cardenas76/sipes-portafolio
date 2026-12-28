"use server";

import { revalidatePath } from "next/cache";
import type { Cliente, ContactoCliente } from "@/lib/clientes/types";
import { SipesApiError } from "@/lib/api/http";
import {
  activarCliente,
  actualizarContacto,
  createCliente,
  crearContacto,
  desactivarCliente,
  updateCliente,
  verificarRepresentacion,
} from "../api/clientes.api";
import type {
  CreateClienteInput,
  CreateContactoInput,
  UpdateClienteInput,
  UpdateContactoInput,
} from "../types/cliente";
import { validarClienteApi, validarContactoApi } from "../utils/validacion";

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
  sesionExpirada?: boolean;
}

interface ErrorResult {
  error: string;
  fieldErrors?: Record<string, string>;
  sesionExpirada?: boolean;
}

function mapBackendError(error: unknown): ErrorResult {
  if (error instanceof SipesApiError) {
    const fieldErrors: Record<string, string> = {};
    for (const mensaje of error.messages) {
      const match = mensaje.match(/^([a-zA-Z0-9_]+(?:\.\d+\.[a-zA-Z0-9_]+)?)\s/);
      const campo = match ? match[1] : "_general";
      if (!fieldErrors[campo]) fieldErrors[campo] = mensaje;
    }

    return {
      error: error.messages.join(". "),
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
      sesionExpirada: error.esSesionExpirada || undefined,
    };
  }

  return { error: "No se pudo completar la operación." };
}

function textoOpcional(valor: string | undefined): string | undefined {
  const limpio = valor?.trim();
  return limpio ? limpio : undefined;
}

function textoActualizable(valor: string | undefined): string | undefined {
  return valor === undefined ? undefined : valor.trim();
}

function normalizarContactoCreacion(input: CreateContactoInput): CreateContactoInput {
  const numeroDocumento = input.numeroDocumento?.trim();
  const conDocumento = Boolean(input.tipoDocumento && numeroDocumento);

  return {
    nombreCompleto: input.nombreCompleto.trim(),
    cargo: textoOpcional(input.cargo),
    email: textoOpcional(input.email),
    telefono: textoOpcional(input.telefono),
    tipoDocumento: conDocumento ? input.tipoDocumento : undefined,
    numeroDocumento: conDocumento ? numeroDocumento : undefined,
    esPrincipal: input.esPrincipal,
    esRepresentanteLegal: input.esRepresentanteLegal,
    recibeComprobante: input.recibeComprobante,
  };
}

function normalizarContactoActualizacion(input: UpdateContactoInput): UpdateContactoInput {
  const numeroDocumento = input.numeroDocumento?.trim();
  const conDocumento = Boolean(input.tipoDocumento && numeroDocumento);

  return {
    nombreCompleto: textoActualizable(input.nombreCompleto),
    cargo: textoActualizable(input.cargo),
    email: textoActualizable(input.email),
    telefono: textoActualizable(input.telefono),
    tipoDocumento: conDocumento ? input.tipoDocumento : undefined,
    numeroDocumento: conDocumento ? numeroDocumento : undefined,
    esPrincipal: input.esPrincipal,
    esRepresentanteLegal: input.esRepresentanteLegal,
    recibeComprobante: input.recibeComprobante,
  };
}

function normalizarCreacion(input: CreateClienteInput): CreateClienteInput {
  const base: CreateClienteInput = {
    tipo: input.tipo,
    tipoDocumento: input.tipoDocumento,
    numeroDocumento: input.numeroDocumento?.trim() || null,
    nombreFacturacion: input.nombreFacturacion.trim(),
    nombreComercial:
      input.tipoDocumento === "RUC" ? textoOpcional(input.nombreComercial) : undefined,
    direccion: textoOpcional(input.direccion),
    distrito: textoOpcional(input.distrito),
    provincia: textoOpcional(input.provincia),
    departamento: textoOpcional(input.departamento),
    observaciones: textoOpcional(input.observaciones),
  };

  if (input.tipo === "PARTICULAR") {
    return {
      ...base,
      telefono: textoOpcional(input.telefono),
      email: textoOpcional(input.email),
    };
  }

  return {
    ...base,
    contactos: (input.contactos ?? []).map((contacto) => normalizarContactoCreacion(contacto)),
  };
}

function normalizarActualizacion(input: UpdateClienteInput): UpdateClienteInput {
  return {
    tipo: input.tipo,
    tipoDocumento: input.tipoDocumento,
    numeroDocumento: input.numeroDocumento === undefined ? undefined : input.numeroDocumento?.trim() || null,
    nombreFacturacion: textoActualizable(input.nombreFacturacion),
    nombreComercial:
      input.tipoDocumento === "DNI" ? undefined : textoActualizable(input.nombreComercial),
    direccion: textoActualizable(input.direccion),
    distrito: textoActualizable(input.distrito),
    provincia: textoActualizable(input.provincia),
    departamento: textoActualizable(input.departamento),
    observaciones: textoActualizable(input.observaciones),
  };
}

export async function actionCrearCliente(
  input: CreateClienteInput,
): Promise<ActionResult<Cliente>> {
  const fieldErrors = validarClienteApi(input, true);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Revisa los datos del cliente.", fieldErrors };
  }

  try {
    const cliente = await createCliente(normalizarCreacion(input));

    revalidatePath("/clientes");
    revalidatePath("/pedidos");

    return { ok: true, data: cliente };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}

export async function actionActualizarCliente(
  id: string,
  input: UpdateClienteInput,
): Promise<ActionResult<Cliente>> {
  const fieldErrors = validarClienteApi(input, false);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Revisa los datos del cliente.", fieldErrors };
  }

  try {
    const cliente = await updateCliente(id, normalizarActualizacion(input));

    revalidatePath("/clientes");
    revalidatePath(`/clientes/${id}`);
    revalidatePath("/pedidos");

    return { ok: true, data: cliente };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}

export async function actionActivarCliente(id: string): Promise<ActionResult<Cliente>> {
  try {
    const cliente = await activarCliente(id);

    revalidatePath("/clientes");
    revalidatePath(`/clientes/${id}`);
    revalidatePath("/pedidos");

    return { ok: true, data: cliente };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}

export async function actionDesactivarCliente(id: string): Promise<ActionResult<Cliente>> {
  try {
    const cliente = await desactivarCliente(id);

    revalidatePath("/clientes");
    revalidatePath(`/clientes/${id}`);
    revalidatePath("/pedidos");

    return { ok: true, data: cliente };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}

export async function actionCrearContacto(
  clienteId: string,
  input: CreateContactoInput,
): Promise<ActionResult<ContactoCliente>> {
  const fieldErrors = validarContactoApi(input);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Revisa los datos del contacto.", fieldErrors };
  }

  try {
    const contacto = await crearContacto(clienteId, normalizarContactoCreacion(input));

    revalidatePath(`/clientes/${clienteId}`);
    revalidatePath("/clientes");

    return { ok: true, data: contacto };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}

export async function actionActualizarContacto(
  clienteId: string,
  contactoId: string,
  input: UpdateContactoInput,
): Promise<ActionResult<ContactoCliente>> {
  const fieldErrors = validarContactoApi(input, "", false);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: "Revisa los datos del contacto.", fieldErrors };
  }

  try {
    const contacto = await actualizarContacto(
      clienteId,
      contactoId,
      normalizarContactoActualizacion(input),
    );

    revalidatePath(`/clientes/${clienteId}`);
    revalidatePath("/clientes");

    return { ok: true, data: contacto };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}

export async function actionVerificarRepresentacion(
  clienteId: string,
  contactoId: string,
): Promise<ActionResult<ContactoCliente>> {
  try {
    const contacto = await verificarRepresentacion(clienteId, contactoId);

    revalidatePath(`/clientes/${clienteId}`);
    revalidatePath("/clientes");

    return { ok: true, data: contacto };
  } catch (error: unknown) {
    return { ok: false, ...mapBackendError(error) };
  }
}
