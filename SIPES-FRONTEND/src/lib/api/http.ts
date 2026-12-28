import { getSessionToken } from "@/lib/auth/session";

const DEFAULT_API_URL = "http://localhost:3001";

/** Mensajes para cuando el backend no manda uno propio. Los 409 y 400 del backend sí traen texto y se muestran tal cual. */
const MENSAJE_POR_ESTADO: Record<number, string> = {
  401: "Tu sesión expiró. Vuelve a iniciar sesión.",
  403: "No tienes permiso para realizar esta acción.",
  404: "No se encontró lo que buscas.",
  429: "Demasiados intentos. Espera un minuto e inténtalo de nuevo.",
  503: "El servicio de archivos no está disponible por el momento.",
};

const ESTADOS_CON_MENSAJE_PROPIO = new Set([401, 403, 429, 503]);

export class SipesApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly messages: string[] = [message],
    /** Cuerpo JSON del error, por si trae datos extra (por ejemplo `numeroEsperado` en un 409). */
    public readonly cuerpo?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "SipesApiError";
  }

  /** 401: sin sesión, token vencido o cuenta desactivada. Hay que volver al login. */
  get esSesionExpirada() {
    return this.status === 401;
  }

  /** 403: el rol no permite la operación. Se conserva la sesión. */
  get esAccesoDenegado() {
    return this.status === 403;
  }

  /** 409: el estado actual no admite la operación (bloque cerrado, duplicado, saldo, etc.). El texto viene de la regla de negocio. */
  get esConflicto() {
    return this.status === 409;
  }
}

/** Extrae el cuerpo de error `{ message: string | string[] }` de NestJS/class-validator. */
export async function leerMensajesDeError(response: Response, fallback: string): Promise<string[]> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) {
      return body.message.length > 0 ? body.message : [fallback];
    }
    if (body.message) return [body.message];
  } catch {
    // El cuerpo puede no ser JSON. Conservamos el mensaje de respaldo con el estado.
  }
  return [fallback];
}

export function getApiUrl() {
  return (process.env.SIPES_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function request<T>(metodo: Metodo, path: string, body?: unknown): Promise<T> {
  const token = await getSessionToken();
  const esFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const headers: Record<string, string> = { Accept: "application/json" };
  // Con FormData el navegador/Node fija el Content-Type con su boundary; no se debe poner a mano.
  if (body !== undefined && !esFormData) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      method: metodo,
      headers,
      cache: "no-store",
      body: body === undefined ? undefined : esFormData ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new SipesApiError("No se pudo conectar con el servidor. Inténtalo de nuevo.", 0);
  }

  if (!response.ok) {
    const fallback = MENSAJE_POR_ESTADO[response.status] ?? `El backend respondió con estado ${response.status}`;
    // En 401, 403, 429 y 503 el texto del backend es genérico (suele venir en inglés): se usa el nuestro.
    // En 400, 404 y 409 el backend explica la regla en español y se muestra tal cual.
    const cuerpo = await response.clone().json()
      .then((b: unknown) => (b && typeof b === "object" ? (b as Record<string, unknown>) : undefined))
      .catch(() => undefined);
    const messages = ESTADOS_CON_MENSAJE_PROPIO.has(response.status)
      ? [fallback]
      : await leerMensajesDeError(response, fallback);
    throw new SipesApiError(messages.join(". "), response.status, messages, cuerpo);
  }

  // 204 o cuerpo vacío (por ejemplo, un DELETE): no hay JSON que leer.
  const texto = await response.text();
  if (!texto) return null as T;
  return JSON.parse(texto) as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>("GET", path);
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>("POST", path, body);
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>("PATCH", path, body);
}

export function apiPut<T>(path: string, body?: unknown): Promise<T> {
  return request<T>("PUT", path, body);
}

export function apiDelete<T>(path: string): Promise<T> {
  return request<T>("DELETE", path);
}
