"use client";

import { X } from "lucide-react";
import type { PrendaEnGrupoRespuesta } from "../api/lista-prendas.api";
import styles from "./lista-prendas.module.css";

interface CabeceraPrendaModalProps {
  titulo: string;
  descripcion: string;
  prenda: PrendaEnGrupoRespuesta;
  onClose: () => void;
}

/** Encabezado común de los modales de una prenda: título, descripción y datos de la prenda como chips. */
export function CabeceraPrendaModal({ titulo, descripcion, prenda, onClose }: CabeceraPrendaModalProps) {
  return (
    <div className={styles.modalHeader}>
      <div className={styles.cabeceraModal}>
        <h2 className={styles.modalTitle}>{titulo}</h2>
        <span className={styles.subtitle}>{descripcion}</span>
        <div className={styles.chipsPrenda}>
          <span className={styles.chipPrenda}>Prenda #{prenda.numero || "S/N"}</span>
          <span className={styles.chipPrenda}>Nombre: {prenda.nombreEnPrenda || "sin nombre"}</span>
          {prenda.disenoNombre ? (
            <span className={`${styles.chipPrenda} ${styles.chipPrendaDiseno}`}>Diseño: {prenda.disenoNombre}</span>
          ) : (
            <span className={`${styles.chipPrenda} ${styles.chipPrendaSin}`}>Sin diseño asignado</span>
          )}
        </div>
      </div>
      <button type="button" className={styles.btnIcon} onClick={onClose} aria-label="Cerrar modal">
        <X size={18} />
      </button>
    </div>
  );
}
