"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { actionContarEntregas } from "@/features/entrega/actions/contadorEntrega.actions";
import type { RolUsuario } from "@/lib/auth/roles";
import styles from "./layout.module.css";

export function ContadorEntregas({ rol }: { rol: RolUsuario }) {
  const [total, setTotal] = useState<number | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    let activo = true;
    let solicitud = 0;
    async function actualizar() {
      if (document.visibilityState !== "visible") return;
      const actual = ++solicitud;
      const resultado = await actionContarEntregas().catch(() => null);
      if (activo && solicitud === actual && resultado !== null) setTotal(resultado);
    }
    function alVolver() { if (document.visibilityState === "visible") void actualizar(); }
    void actualizar();
    const intervalo = window.setInterval(actualizar, 60_000);
    window.addEventListener("sipes:entregas-actualizadas", actualizar);
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      activo = false;
      window.clearInterval(intervalo);
      window.removeEventListener("sipes:entregas-actualizadas", actualizar);
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [pathname]);

  if (!total) return null;
  const descripcion = rol === "RECEPCIONISTA" ? "envíos propios pendientes de confirmación" : "pedidos pendientes de atender";
  return <span className={styles.contadorNotificaciones} aria-label={`${total} ${descripcion}`}>{total > 99 ? "99+" : total}</span>;
}
