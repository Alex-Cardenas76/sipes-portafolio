"use client";

import type { UsuarioSesion } from "@/lib/auth/types";
import { MENU_PRINCIPAL } from "@/lib/navigation/menus";
import { SidebarShell } from "./SidebarShell";

export function MainSidebar({ usuario }: { usuario: UsuarioSesion | null }) {
  return <SidebarShell usuario={usuario} secciones={MENU_PRINCIPAL} etiquetaNavegacion="Navegación principal" />;
}
