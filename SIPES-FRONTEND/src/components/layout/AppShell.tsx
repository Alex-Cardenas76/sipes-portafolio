"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { UsuarioSesion } from "@/lib/auth/types";
import { MainSidebar } from "./MainSidebar";
import { PedidoSidebar } from "./PedidoSidebar";
import styles from "./layout.module.css";

interface AppShellProps {
  children: ReactNode;
  /** Persona con sesión iniciada; la lee el layout en el servidor. */
  usuario: UsuarioSesion | null;
}

export function AppShell({ children, usuario }: AppShellProps) {
  const pathname = usePathname();

  // Si la ruta activa empieza con /pedidos/[id] (excepto /pedidos/nuevo), activa PedidoSidebar
  const match = pathname.match(/^\/pedidos\/([^/]+)/);
  const isPedidoContext = Boolean(match && match[1] !== "nuevo");
  const pedidoId = isPedidoContext ? match![1] : "";

  return (
    <div className={styles.shell}>
      <Suspense fallback={<aside className={styles.sidebarFallback} />}>
        {isPedidoContext ? <PedidoSidebar pedidoId={pedidoId} usuario={usuario} /> : <MainSidebar usuario={usuario} />}
      </Suspense>
      <div className={styles.workspace}>
        <div key={pathname} className={styles.content}>{children}</div>
      </div>
    </div>
  );
}
