import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./session-cookie";
import { decodificarToken, tokenVigente } from "./token";
import type { UsuarioSesion } from "./types";

export { SESSION_COOKIE };

/** Devuelve el token solo si existe y no está vencido; así no se envían peticiones con un token que el backend va a rechazar. */
export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value ?? null;
  if (!token) return null;

  const datos = decodificarToken(token);
  if (!datos || !tokenVigente(datos)) return null;
  return token;
}

/** Datos del usuario para mostrar en pantalla. La firma del token no se verifica aquí; ver `decodificarToken`. */
export async function getUserFromToken(): Promise<UsuarioSesion | null> {
  const token = await getSessionToken();
  if (!token) return null;

  const datos = decodificarToken(token);
  if (!datos) return null;

  return { id: datos.id, email: datos.email, nombre: datos.nombre, rol: datos.rol };
}
