"use client";

import { useEffect, useState } from "react";
import { actionContarNoLeidas } from "@/features/notificaciones/actions/notificaciones.actions";
import styles from "./layout.module.css";

export function ContadorNotificaciones({ pedidoId }: { pedidoId?: string }) {
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let activo = true;
    let solicitud = 0;

    async function actualizar() {
      if (document.visibilityState !== "visible") return;
      const actual = ++solicitud;
      try {
        const resultado = await actionContarNoLeidas(pedidoId);
        if (activo && actual === solicitud && resultado.ok && resultado.data) setTotal(resultado.data.total);
      } catch {
        // Conserva el último valor y vuelve a intentar en la siguiente actualización.
      }
    }

    function alVolver() {
      if (document.visibilityState === "visible") void actualizar();
    }

    void actualizar();
    const intervalo = window.setInterval(actualizar, 60_000);
    window.addEventListener("sipes:notificaciones-actualizadas", actualizar);
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      activo = false;
      window.clearInterval(intervalo);
      window.removeEventListener("sipes:notificaciones-actualizadas", actualizar);
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [pedidoId]);

  if (total === 0) return null;
  const descripcion = pedidoId ? "avisos sin leer de este pedido" : "avisos y preparaciones pendientes";
  return <span className={styles.contadorNotificaciones} aria-label={`${total >= 200 ? "200 o más" : total} ${descripcion}`}>{total >= 200 ? "200+" : total}</span>;
}
