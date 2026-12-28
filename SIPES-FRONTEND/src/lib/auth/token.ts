import { esRolUsuario } from "./roles";
import type { UsuarioSesion } from "./types";

export interface DatosToken extends UsuarioSesion {
  /** Momento de expiración, en segundos desde 1970 (campo `exp` del JWT). */
  exp: number | null;
}

/**
 * Lee los datos del JWT SIN verificar la firma. Sirve para mostrar el nombre y el rol
 * y para saber si el token venció. No es una prueba de identidad: el backend es quien
 * valida el token en cada petición y responde 401 si no sirve.
 *
 * Usa solo `atob` y `TextDecoder`, para funcionar igual en el proxy y en el servidor.
 */
export function decodificarToken(token: string): DatosToken | null {
  try {
    const parte = token.split(".")[1];
    if (!parte) return null;

    const base64 = parte.replace(/-/g, "+").replace(/_/g, "/");
    const relleno = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binario = atob(relleno);
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as Partial<UsuarioSesion> & {
      sub?: string;
      exp?: number;
    };
    const id = payload.id ?? payload.sub;

    if (!id || !payload.email || !esRolUsuario(payload.rol)) return null;

    return {
      id,
      email: payload.email,
      nombre: payload.nombre ?? payload.email,
      rol: payload.rol,
      exp: typeof payload.exp === "number" ? payload.exp : null,
    };
  } catch {
    return null;
  }
}

/** Verdadero si el token no tiene `exp` o si todavía no llegó. */
export function tokenVigente(datos: DatosToken, ahoraMs: number = Date.now()): boolean {
  return datos.exp === null || datos.exp * 1000 > ahoraMs;
}

/** Segundos que le quedan al token, o `null` si no declara expiración. */
export function segundosRestantes(datos: DatosToken, ahoraMs: number = Date.now()): number | null {
  if (datos.exp === null) return null;
  return Math.max(0, Math.floor(datos.exp - ahoraMs / 1000));
}
