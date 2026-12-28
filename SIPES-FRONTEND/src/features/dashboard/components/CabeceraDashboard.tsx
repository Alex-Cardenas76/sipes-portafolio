"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, LayoutDashboard, RotateCw } from "lucide-react";
import styles from "./dashboard.module.css";

export function CabeceraDashboard({ titulo = "Dashboard", rol, fecha, descripcion, accesos }: {
  titulo?: string;
  rol: string;
  fecha: string;
  descripcion: string;
  accesos?: ReactNode;
}) {
  const router = useRouter();
  const [actualizando, iniciarActualizacion] = useTransition();

  return (
    <header className={styles.dashboardHeader}>
      <div className={styles.headerIdentity}>
        <span className={styles.headerIcon}><LayoutDashboard size={24} aria-hidden="true" /></span>
        <div>
          <h1>{titulo}</h1>
          <p className={styles.subtitle}>{descripcion}</p>
        </div>
      </div>
      <div className={styles.headerToolbar}>
        <span className={styles.roleBadge}>{rol}</span>
        <span className={styles.operatingDate}>
          <CalendarDays size={16} aria-hidden="true" />
          <time dateTime={fecha}>{fecha.split("-").reverse().join("/")}</time>
        </span>
        <button type="button" className={styles.refreshButton} disabled={actualizando} onClick={() => iniciarActualizacion(() => router.refresh())}>
          <RotateCw size={16} aria-hidden="true" />
          {actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      {accesos && <div className={styles.headerAccess}>{accesos}</div>}
    </header>
  );
}
