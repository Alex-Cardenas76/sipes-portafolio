import type { UsuarioSesion } from "@/lib/auth/types";

export interface RespuestaLogin {
  accessToken: string;
  user: UsuarioSesion;
}
