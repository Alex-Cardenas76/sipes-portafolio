"use server";

import { z } from "zod";
import { getApiUrl, leerMensajesDeError } from "@/lib/api/http";
import { validarContrasena } from "@/features/usuarios/utils/contrasena";
import type { ModoCuenta } from "../types/cuenta";

const rutas: Record<ModoCuenta, string> = {
  activar: "/api/auth/invitaciones/aceptar",
  recuperar: "/api/auth/recuperar-contrasena",
  restablecer: "/api/auth/restablecer-contrasena",
  verificar: "/api/auth/verificar-correo",
};

const emailSchema = z.string().trim().email().max(254);

export async function actionCuenta(modo: ModoCuenta, datos: FormData) {
  if (!Object.hasOwn(rutas, modo)) return { ok: false, mensaje: "Acción no válida." };

  let cuerpo: { email: string } | { token: string; password?: string };
  if (modo === "recuperar") {
    const email = emailSchema.safeParse(datos.get("email"));
    if (!email.success) return { ok: false, mensaje: "Ingresa un correo electrónico válido." };
    cuerpo = { email: email.data };
  } else {
    const token = datos.get("token");
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return { ok: false, mensaje: "El enlace no es válido. Usa el enlace completo del correo." };
    }
    cuerpo = { token };
    if (modo !== "verificar") {
      const password = datos.get("password");
      if (typeof password !== "string") return { ok: false, mensaje: "Ingresa una contraseña." };
      const error = validarContrasena(password);
      if (error) return { ok: false, mensaje: error };
      if (new TextEncoder().encode(password).length > 72) {
        return { ok: false, mensaje: "La contraseña supera el límite. Acórtala e inténtalo de nuevo." };
      }
      if (password !== datos.get("confirmacion")) {
        return { ok: false, mensaje: "Las contraseñas no coinciden." };
      }
      cuerpo.password = password;
    }
  }

  try {
    const respuesta = await fetch(getApiUrl() + rutas[modo], {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      redirect: "error",
    });
    if (respuesta.ok) return { ok: true };
    if (respuesta.status === 429) {
      return { ok: false, mensaje: "Demasiados intentos. Espera un minuto e inténtalo de nuevo." };
    }
    const fallback = "No se pudo completar la solicitud. Inténtalo de nuevo.";
    const mensajes = respuesta.status === 400 || respuesta.status === 409
      ? await leerMensajesDeError(respuesta, fallback)
      : [fallback];
    return { ok: false, mensaje: mensajes.join(". ") };
  } catch {
    return { ok: false, mensaje: "No pudimos conectarnos con el servidor. Inténtalo de nuevo." };
  }
}
