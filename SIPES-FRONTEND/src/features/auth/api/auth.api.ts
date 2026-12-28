import { SipesApiError, getApiUrl, leerMensajesDeError } from "@/lib/api/http";
import type { RespuestaLogin } from "../types/auth";

export async function loginConBackend(email: string, password: string): Promise<RespuestaLogin> {
  let response: Response;
  try {
    response = await fetch(`${getApiUrl()}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
  } catch {
    throw new SipesApiError("No se pudo conectar con el servidor. Inténtalo de nuevo.", 0);
  }

  if (!response.ok) {
    // 429: el backend limita el login a 5 intentos por minuto por IP.
    const fallback =
      response.status === 429
        ? "Demasiados intentos. Espera un minuto e inténtalo de nuevo."
        : `El backend respondió con estado ${response.status}`;
    const messages = response.status === 429 ? [fallback] : await leerMensajesDeError(response, fallback);
    throw new SipesApiError(messages.join(". "), response.status, messages);
  }

  return (await response.json()) as RespuestaLogin;
}
