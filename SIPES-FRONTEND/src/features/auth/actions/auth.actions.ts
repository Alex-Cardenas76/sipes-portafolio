"use server";

import { cookies, headers } from "next/headers";
import { loginConBackend } from "../api/auth.api";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { decodificarToken, segundosRestantes } from "@/lib/auth/token";
import { SipesApiError } from "@/lib/api/http";
import { getRetryAfterSeconds, registerFailedAttempt, clearAttempts } from "@/lib/auth/rateLimit";

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS_PER_EMAIL = 5;
const MAX_ATTEMPTS_PER_IP = 20;

async function getClientIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return store.get("x-real-ip") ?? "unknown";
}

function formatRetryMessage(retryAfterSeconds: number): string {
  const minutos = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Demasiados intentos fallidos. Intenta de nuevo en ${minutos} minuto${minutos === 1 ? "" : "s"}.`;
}

export async function actionLogin(formData: FormData): Promise<ActionResult> {
  const email = (formData.get("email") as string)?.trim() ?? "";
  const password = (formData.get("password") as string) ?? "";

  if (!email || !password) {
    return { ok: false, error: "Correo y contraseña son obligatorios." };
  }

  const ip = await getClientIp();
  const emailKey = `email:${email.toLowerCase()}`;
  const ipKey = `ip:${ip}`;

  const emailRetryAfter = getRetryAfterSeconds(emailKey, MAX_ATTEMPTS_PER_EMAIL);
  const ipRetryAfter = getRetryAfterSeconds(ipKey, MAX_ATTEMPTS_PER_IP);
  const retryAfter = Math.max(emailRetryAfter, ipRetryAfter);

  if (retryAfter > 0) {
    return { ok: false, error: formatRetryMessage(retryAfter) };
  }

  try {
    const { accessToken, user } = await loginConBackend(email, password);
    clearAttempts(emailKey);
    clearAttempts(ipKey);

    // La cookie dura lo mismo que el JWT (24 h en el backend). Si el token no declara expiración, 8 h.
    const datosToken = decodificarToken(accessToken);
    const duracion = (datosToken && segundosRestantes(datosToken)) || 60 * 60 * 8;

    const store = await cookies();
    store.set(SESSION_COOKIE, accessToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: duracion,
      secure: process.env.NODE_ENV === "production",
    });

    return { ok: true, data: user };
  } catch (error: unknown) {
    const esFalloDeCredenciales =
      error instanceof SipesApiError && (error.status === 401 || error.status === 400);

    if (esFalloDeCredenciales || !(error instanceof SipesApiError)) {
      registerFailedAttempt(emailKey, LOGIN_WINDOW_MS);
      registerFailedAttempt(ipKey, LOGIN_WINDOW_MS);
    }

    if (error instanceof SipesApiError && error.status === 401) {
      return { ok: false, error: "Correo o contraseña incorrectos." };
    }

    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo iniciar sesión. Inténtalo de nuevo.",
    };
  }
}
