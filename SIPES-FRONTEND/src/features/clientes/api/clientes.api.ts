import { apiPatch, apiPost } from "@/lib/api/http";
import type { Cliente, ContactoCliente } from "@/lib/clientes/types";
import type {
  CreateClienteInput,
  CreateContactoInput,
  UpdateClienteInput,
  UpdateContactoInput,
} from "../types/cliente";

export async function createCliente(input: CreateClienteInput): Promise<Cliente> {
  return apiPost<Cliente>("/api/clientes", input);
}

export async function updateCliente(id: string, input: UpdateClienteInput): Promise<Cliente> {
  return apiPatch<Cliente>(`/api/clientes/${encodeURIComponent(id)}`, input);
}

export async function activarCliente(id: string): Promise<Cliente> {
  return apiPatch<Cliente>(`/api/clientes/${encodeURIComponent(id)}/activar`);
}

export async function desactivarCliente(id: string): Promise<Cliente> {
  return apiPatch<Cliente>(`/api/clientes/${encodeURIComponent(id)}/desactivar`);
}

export async function crearContacto(
  clienteId: string,
  input: CreateContactoInput,
): Promise<ContactoCliente> {
  return apiPost<ContactoCliente>(
    `/api/clientes/${encodeURIComponent(clienteId)}/contactos`,
    input,
  );
}

export async function actualizarContacto(
  clienteId: string,
  contactoId: string,
  input: UpdateContactoInput,
): Promise<ContactoCliente> {
  return apiPatch<ContactoCliente>(
    `/api/clientes/${encodeURIComponent(clienteId)}/contactos/${encodeURIComponent(contactoId)}`,
    input,
  );
}

export async function verificarRepresentacion(
  clienteId: string,
  contactoId: string,
): Promise<ContactoCliente> {
  return apiPost<ContactoCliente>(
    `/api/clientes/${encodeURIComponent(clienteId)}/contactos/${encodeURIComponent(contactoId)}/verificar-representacion`,
  );
}
