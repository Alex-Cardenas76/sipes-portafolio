"use server";

import { revalidatePath } from "next/cache";
import { resultadoDeError, type ResultadoAccion } from "@/lib/api/errores";
import {
  activarUsuario,
  cambiarPasswordUsuario,
  invitarUsuario,
  reenviarInvitacion,
  solicitarCambioCorreo,
  desactivarUsuario,
  updateUsuario,
} from "../api/usuarios.api";
import type { EnvioCorreoUsuario, InvitarUsuarioInput, UpdateUsuarioInput, UsuarioInvitado, UsuarioItem } from "../types/usuario";
import { validarContrasena } from "../utils/contrasena";

const RUTAS_USUARIOS = ["/usuarios", "/administracion/usuarios"];

function refrescarUsuarios() {
  RUTAS_USUARIOS.forEach((ruta) => revalidatePath(ruta));
}

export async function actionInvitarUsuario(data: InvitarUsuarioInput): Promise<ResultadoAccion<UsuarioInvitado>> {
  const nombre = data.nombre?.trim();
  const email = data.email?.trim().toLowerCase();
  if (!nombre) return { ok: false, error: "El nombre es obligatorio." };
  if (!email || !data.rol) return { ok: false, error: "Completa el correo y el rol." };

  try {
    const usuario = await invitarUsuario({ nombre, email, rol: data.rol });
    refrescarUsuarios();
    return { ok: true, data: usuario };
  } catch (error) {
    return resultadoDeError(error, "No se pudo crear la invitación.");
  }
}

export async function actionReenviarInvitacion(id: string): Promise<ResultadoAccion<EnvioCorreoUsuario>> {
  try {
    return { ok: true, data: await reenviarInvitacion(id) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo reenviar la invitación.");
  }
}

export async function actionSolicitarCambioCorreo(id: string, direccion: string): Promise<ResultadoAccion<EnvioCorreoUsuario>> {
  const email = direccion?.trim().toLowerCase();
  if (!email) return { ok: false, error: "Ingresa un correo electrónico." };

  try {
    return { ok: true, data: await solicitarCambioCorreo(id, email) };
  } catch (error) {
    return resultadoDeError(error, "No se pudo solicitar la verificación del correo.");
  }
}

export async function actionActualizarUsuario(id: string, data: UpdateUsuarioInput): Promise<ResultadoAccion<UsuarioItem>> {
  if (data.nombre !== undefined && !data.nombre.trim()) {
    return { ok: false, error: "El nombre no puede estar vacío." };
  }

  try {
    const usuario = await updateUsuario(id, {
      ...data,
      nombre: data.nombre?.trim(),
    });

    refrescarUsuarios();
    return { ok: true, data: usuario };
  } catch (error) {
    return resultadoDeError(error, "No se pudo actualizar el usuario.");
  }
}

export async function actionToggleEstadoUsuario(id: string, activo: boolean): Promise<ResultadoAccion> {
  try {
    if (activo) {
      await activarUsuario(id);
    } else {
      await desactivarUsuario(id);
    }
    refrescarUsuarios();
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo cambiar el estado del usuario.");
  }
}

export async function actionCambiarPassword(id: string, currentPassword: string, newPassword: string): Promise<ResultadoAccion> {
  if (!currentPassword) {
    return { ok: false, error: "La contraseña actual es obligatoria." };
  }
  const errorContrasena = validarContrasena(newPassword);
  if (errorContrasena) {
    return { ok: false, error: errorContrasena };
  }

  try {
    await cambiarPasswordUsuario(id, { currentPassword, newPassword });
    refrescarUsuarios();
    return { ok: true };
  } catch (error) {
    return resultadoDeError(error, "No se pudo cambiar la contraseña.");
  }
}
