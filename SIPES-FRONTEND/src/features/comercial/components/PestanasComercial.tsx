"use client";

import { useState, type ReactNode } from "react";
import { Calculator, FileCheck2, FileText, Wallet } from "lucide-react";
import styles from "./comercial.module.css";

type Pestana = "costos" | "confirmacion" | "pagos" | "proformas";

interface PestanasComercialProps {
  totalCostos: number;
  totalConfirmaciones: number;
  totalPagos: number;
  totalProformas: number;
  costosRequierenRevision: boolean;
  pagosRequierenConfirmacion: boolean;
  costosContenido: ReactNode;
  confirmacionContenido: ReactNode;
  pagosContenido: ReactNode;
  proformasContenido: ReactNode;
}

export function PestanasComercial({
  totalCostos,
  totalConfirmaciones,
  totalPagos,
  totalProformas,
  costosRequierenRevision,
  pagosRequierenConfirmacion,
  costosContenido,
  confirmacionContenido,
  pagosContenido,
  proformasContenido,
}: PestanasComercialProps) {
  const [activa, setActiva] = useState<Pestana>("costos");

  const pestanas: Array<{ id: Pestana; nombre: string; total: number; icono: typeof FileText; aviso?: string; contenido: ReactNode }> = [
    {
      id: "costos",
      nombre: "Costos del pedido",
      total: totalCostos,
      icono: Calculator,
      aviso: costosRequierenRevision ? "Hay ajustes pendientes de revisar" : undefined,
      contenido: costosContenido,
    },
    { id: "confirmacion", nombre: "Confirmación", total: totalConfirmaciones, icono: FileCheck2, contenido: confirmacionContenido },
    {
      id: "pagos",
      nombre: "Pagos",
      total: totalPagos,
      icono: Wallet,
      aviso: pagosRequierenConfirmacion ? "Requiere una confirmación aceptada" : undefined,
      contenido: pagosContenido,
    },
    { id: "proformas", nombre: "Proformas (opcional)", total: totalProformas, icono: FileText, contenido: proformasContenido },
  ];

  return (
    <div className={styles.pestanasComercial}>
      <nav className={styles.tabsComercial} role="tablist" aria-label="Secciones comerciales">
        {pestanas.map(({ id, nombre, total, icono: Icono, aviso }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={activa === id}
            aria-controls={`panel-${id}`}
            className={`${styles.tabComercial} ${activa === id ? styles.tabComercialActiva : ""}`}
            onClick={() => setActiva(id)}
          >
            <Icono size={16} aria-hidden="true" />
            {nombre}
            <span className={styles.contadorTab}>{total}</span>
            {aviso && <span className={styles.puntoAviso} title={aviso} aria-label={aviso} />}
          </button>
        ))}
      </nav>

      {pestanas.map(({ id, contenido }) => (
        <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={activa !== id}>
          {contenido}
        </div>
      ))}
    </div>
  );
}
