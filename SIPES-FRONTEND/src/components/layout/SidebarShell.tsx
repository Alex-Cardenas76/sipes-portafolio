"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ComponentType, type ReactNode } from "react";
import { BookOpen, Bell, ClipboardList, Files, FileText, History, Layers, LayoutDashboard, ListChecks, Palette, PackageCheck, Route, Shirt, ShoppingBag, Tag, UserCheck, Users, Factory, type LucideProps, Menu } from "lucide-react";
import { actionLogout } from "@/lib/auth/actions";
import { ROLES_CONFIG } from "@/lib/auth/roles";
import type { UsuarioSesion } from "@/lib/auth/types";
import { itemActivo, menuParaRol, type IconoMenu, type SeccionMenu } from "@/lib/navigation/menus";
import styles from "./layout.module.css";
import { ContadorNotificaciones } from "./ContadorNotificaciones";
import { ContadorEntregas } from "./ContadorEntregas";

const ICONOS: Record<IconoMenu, ComponentType<LucideProps>> = {
  dashboard: LayoutDashboard,
  pedidos: ShoppingBag,
  clientes: Users,
  taller: Layers,
  notificaciones: Bell,
  usuarios: UserCheck,
  catalogos: BookOpen,
  tarifas: Tag,
  registro: History,
  resumen: Route,
  datos: ClipboardList,
  lista: ListChecks,
  disenos: Palette,
  comercial: FileText,
  preparacion: Files,
  produccion: Factory,
  entrega: PackageCheck,
  historial: History,
  mockup: Palette,
  participantes: Users,
  prendas: Shirt,
};

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const texto = partes.length > 1 ? `${partes[0][0]}${partes[1][0]}` : (partes[0]?.slice(0, 2) ?? "?");
  return texto.toUpperCase();
}

interface SidebarShellProps {
  usuario: UsuarioSesion | null;
  pedidoId?: string;
  secciones: SeccionMenu[];
  etiquetaNavegacion: string;
  /** Contenido opcional entre el logo y el menú (por ejemplo, el enlace "Volver a pedidos"). */
  encabezado?: ReactNode;
}

/**
 * Estructura común de las barras laterales: logo, menú filtrado por rol, datos de la
 * persona que inició sesión y botón de cerrar sesión. El contenido del menú vive en
 * `lib/navigation/menus.ts`; aquí no se declaran enlaces.
 */
export function SidebarShell({ usuario, secciones, etiquetaNavegacion, encabezado, pedidoId }: SidebarShellProps) {
  const pathname = usePathname();
  const esResumenDemo = pathname === "/resumen-operativo";
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const visibles = menuParaRol(secciones, usuario?.rol);
  const nombreVisible = usuario?.nombre.trim() || usuario?.email || "Sin sesión";
  const detalleUsuario = usuario && usuario.email !== nombreVisible
    ? `${nombreVisible} · ${usuario.email}`
    : nombreVisible;

  async function cerrarSesion() {
    await actionLogout();
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <button className={styles.menuButton} onClick={() => setOpen(true)} aria-label="Abrir menú">
        <Menu size={20} aria-hidden="true" />
      </button>
      {open && <button className={styles.backdrop} onClick={() => setOpen(false)} aria-label="Cerrar menú" />}
      <aside className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}>
        <div className={`${styles.brand} ${!encabezado ? styles.brandDivider : ""}`}>
          <Link href="/pedidos" style={{ display: "inline-flex", alignItems: "center" }}>
            <Image
              src="/logo.png"
              alt="Sublitex"
              width={150}
              height={28}
              priority
              className={styles.brandLogo}
              style={{ height: "32px", width: "auto" }}
            />
          </Link>
        </div>

        {encabezado}

        <nav className={styles.nav} aria-label={etiquetaNavegacion}>
          {visibles.map((seccion) => (
            <div className={styles.navSection} key={seccion.titulo}>
              {seccion.titulo && <p>{seccion.titulo}</p>}
              {seccion.items.map((item) => {
                const Icono = ICONOS[item.icono];
                return (
                  <Link
                    className={`${styles.navItem} ${itemActivo(item, pathname) ? styles.active : ""}`}
                    href={item.href}
                    prefetch={esResumenDemo ? false : undefined}
                    key={`${item.href}-${item.etiqueta}`}
                    onClick={() => setOpen(false)}
                  >
                    <Icono size={16} />
                    <span>{item.etiqueta}</span>
                    {!esResumenDemo && item.icono === "notificaciones" && <ContadorNotificaciones key={pedidoId ?? "general"} pedidoId={pedidoId} />}
                    {!esResumenDemo && item.href === "/despacho" && (usuario?.rol === "RECEPCIONISTA" || usuario?.rol === "DESPACHO") && <ContadorEntregas rol={usuario.rol} />}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <span className={styles.avatar} aria-hidden="true">{usuario ? iniciales(nombreVisible) : "?"}</span>
          <div className={styles.sidebarIdentity}>
            <strong title={usuario ? detalleUsuario : undefined}>{nombreVisible}</strong>
            <small>{usuario ? ROLES_CONFIG[usuario.rol].label : ""}</small>
          </div>
        </div>
        <button className={styles.logoutButton} type="button" onClick={() => void cerrarSesion()}>
          Cerrar sesión
        </button>
      </aside>
    </>
  );
}
