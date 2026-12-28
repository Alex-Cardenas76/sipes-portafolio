"use client";

import Link from "next/link";
import type { UsuarioSesion } from "@/lib/auth/types";
import { menuPedido } from "@/lib/navigation/menus";
import { SidebarShell } from "./SidebarShell";

interface PedidoSidebarProps {
  pedidoId: string;
  usuario: UsuarioSesion | null;
}

export function PedidoSidebar({ pedidoId, usuario }: PedidoSidebarProps) {
  return (
    <SidebarShell
      usuario={usuario}
      pedidoId={pedidoId}
      secciones={menuPedido(pedidoId)}
      etiquetaNavegacion="Navegación del pedido"
      encabezado={
        <div style={{ marginBottom: "18px", padding: "0 10px" }}>
          <Link
            href="/pedidos"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              color: "var(--sky-dark)",
              fontSize: "0.79rem",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            ← Volver a pedidos
          </Link>
        </div>
      }
    />
  );
}
