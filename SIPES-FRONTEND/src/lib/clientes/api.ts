import { apiGet } from "@/lib/api/http";
import type { Cliente, ClienteDetalle } from "./types";

export async function getClientes(q?: string, incluirInactivos = false): Promise<Cliente[]> {
  const query = new URLSearchParams();
  if (q?.trim()) query.set("q", q.trim());
  if (incluirInactivos) query.set("incluirInactivos", "true");

  const texto = query.toString();
  return apiGet<Cliente[]>(`/api/clientes${texto ? `?${texto}` : ""}`);
}

export async function getCliente(id: string): Promise<ClienteDetalle> {
  return apiGet<ClienteDetalle>(`/api/clientes/${encodeURIComponent(id)}`);
}
