import { apiGet, apiPost, apiPatch } from "@/lib/api/http";
import type {
  UsuarioItem,
  DisenadorItem,
  EnvioCorreoUsuario,
  InvitarUsuarioInput,
  UsuarioInvitado,
  UpdateUsuarioInput,
} from "../types/usuario";

export async function getUsuarios(rol?: string): Promise<UsuarioItem[]> {
  const query = rol ? `?rol=${encodeURIComponent(rol)}` : "";
  return apiGet<UsuarioItem[]>(`/api/auth${query}`);
}

export async function getDisenadores(): Promise<DisenadorItem[]> {
  return apiGet<DisenadorItem[]>("/api/auth/disenadores");
}

export function invitarUsuario(datos: InvitarUsuarioInput): Promise<UsuarioInvitado> {
  return apiPost<UsuarioInvitado>("/api/auth/invitaciones", datos);
}

export function reenviarInvitacion(id: string): Promise<EnvioCorreoUsuario> {
  return apiPost<EnvioCorreoUsuario>(`/api/auth/invitaciones/${encodeURIComponent(id)}/reenviar`);
}

export function solicitarCambioCorreo(id: string, email: string): Promise<EnvioCorreoUsuario> {
  return apiPost<EnvioCorreoUsuario>(`/api/auth/${encodeURIComponent(id)}/cambio-correo`, { email });
}

export async function updateUsuario(
  id: string,
  data: UpdateUsuarioInput
): Promise<UsuarioItem> {
  return apiPatch<UsuarioItem>(`/api/auth/${encodeURIComponent(id)}`, data);
}

export async function desactivarUsuario(id: string): Promise<UsuarioItem> {
  return apiPatch<UsuarioItem>(`/api/auth/${encodeURIComponent(id)}/desactivar`);
}

export async function activarUsuario(id: string): Promise<UsuarioItem> {
  return apiPatch<UsuarioItem>(`/api/auth/${encodeURIComponent(id)}/activar`);
}

export interface CambiarPasswordInput {
  currentPassword: string;
  newPassword: string;
}

export async function cambiarPasswordUsuario(
  id: string,
  data: CambiarPasswordInput
): Promise<{ message: string }> {
  return apiPatch<{ message: string }>(
    `/api/auth/${encodeURIComponent(id)}/password`,
    {
      newPassword: data.newPassword,
      currentPassword: data.currentPassword.trim(),
    }
  );
}
