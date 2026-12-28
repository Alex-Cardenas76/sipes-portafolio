import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session-cookie";
import { rutaInternaSegura } from "@/lib/navigation/ruta-segura";

/**
 * Cierra la sesión local y manda al login. Se usa cuando el token venció o el backend
 * respondió 401 (cuenta desactivada o token inválido). Un Server Component no puede
 * borrar cookies, por eso esto es una ruta aparte.
 */
export function GET(request: NextRequest) {
  const destino = new URL("/login", request.url);
  destino.searchParams.set("expirada", "1");

  const volver = rutaInternaSegura(request.nextUrl.searchParams.get("volver"));
  if (volver) destino.searchParams.set("volver", volver);

  const respuesta = NextResponse.redirect(destino);
  respuesta.cookies.delete(SESSION_COOKIE);
  return respuesta;
}
