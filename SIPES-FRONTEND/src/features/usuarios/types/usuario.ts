import type { RolUsuario } from "@/lib/auth/roles";

export interface UsuarioItem {
  id: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
  creadoEn: string;
  invitacionPendiente?: boolean;
  correoVerificado?: boolean;
}

export interface DisenadorItem {
  id: string;
  nombre: string;
  activo: boolean;
}

export interface InvitarUsuarioInput {
  email: string;
  nombre: string;
  rol: RolUsuario;
}

export interface EnvioCorreoUsuario {
  correoEnviado: boolean;
}

export type UsuarioInvitado = UsuarioItem & EnvioCorreoUsuario;

export interface UpdateUsuarioInput {
  nombre?: string;
  rol?: RolUsuario;
  activo?: boolean;
}
