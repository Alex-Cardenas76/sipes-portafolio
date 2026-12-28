import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session-cookie";
import { decodificarToken, tokenVigente } from "@/lib/auth/token";

/** Rutas que se ven sin iniciar sesión. */
const RUTAS_PUBLICAS = [
  "/login", "/sesion", "/lista", "/grupo", "/participante",
  "/activar-cuenta", "/recuperar-contrasena", "/restablecer-contrasena", "/verificar-correo",
];

function esPublica(pathname: string) {
  return RUTAS_PUBLICAS.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

/**
 * Primera barrera de acceso: sin cookie, o con un token vencido, se manda al login
 * conservando la ruta a la que se quería entrar (`?volver=`).
 *
 * No reemplaza la autorización real. El backend valida el token en cada petición y
 * las acciones del servidor vuelven a comprobar la sesión.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (esPublica(pathname)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const datos = token ? decodificarToken(token) : null;

  if (datos && tokenVigente(datos)) return NextResponse.next();

  // Si había una cookie vencida o dañada, pasa por /sesion/expirada para borrarla.
  const destino = new URL(token ? "/sesion/expirada" : "/login", request.url);
  if (pathname !== "/") destino.searchParams.set("volver", `${pathname}${search}`);

  // Una acción del servidor (POST con `next-action`) espera una respuesta de Next. Si se le devuelve
  // el HTML del login falla con "An unexpected response was received from the server", así que se
  // le indica la redirección con la cabecera que entiende el cliente.
  if (request.headers.has("next-action")) {
    return new NextResponse(null, {
      status: 200,
      headers: {
        "content-type": "text/plain",
        "x-action-redirect": `${destino.pathname}${destino.search};replace`,
      },
    });
  }
  return NextResponse.redirect(destino);
}

export const config = {
  // Se excluyen los recursos estáticos y las rutas /api propias de Next (por ejemplo, descargas).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff|woff2|ttf|otf)$).*)"],
};
