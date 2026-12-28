"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import styles from "./catalogosAdmin.module.css";

export type Resultado = { ok: boolean; error?: string };

/** Ejecuta una acción del catálogo, muestra su error y refresca los datos de la página al terminar. */
export function useGuardar() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function ejecutar(operacion: () => Promise<Resultado>, alExito?: () => void) {
    setError(null);
    iniciar(async () => {
      const resultado = await operacion();
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar el cambio.");
        return;
      }
      alExito?.();
      router.refresh();
    });
  }

  return { pendiente, error, setError, ejecutar };
}

export function Interruptor({
  activo,
  etiqueta,
  deshabilitado,
  onCambiar,
}: {
  activo: boolean;
  etiqueta: string;
  deshabilitado?: boolean;
  onCambiar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      title={etiqueta}
      className={styles.interruptor}
      disabled={deshabilitado}
      onClick={onCambiar}
    />
  );
}

export function EstadoActivo({
  activo,
  etiqueta,
  deshabilitado,
  onCambiar,
}: {
  activo: boolean;
  etiqueta: string;
  deshabilitado?: boolean;
  onCambiar: () => void;
}) {
  return (
    <span className={styles.celdaEstado}>
      <Interruptor activo={activo} etiqueta={etiqueta} deshabilitado={deshabilitado} onCambiar={onCambiar} />
      <span className={`${styles.insignia} ${activo ? styles.insigniaVerde : styles.insigniaGris}`}>
        {activo ? "Activo" : "Inactivo"}
      </span>
    </span>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  ancho,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  ancho?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={`${styles.campo} ${ancho ? styles.ancho : ""}`}>
      <span>{etiqueta}</span>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </label>
  );
}

export function ModalCatalogo({
  titulo,
  subtitulo,
  textoGuardar = "Guardar",
  onClose,
  onGuardar,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  textoGuardar?: string;
  onClose: () => void;
  onGuardar: (datos: FormData) => Promise<Resultado>;
  children: ReactNode;
}) {
  const { pendiente, error, ejecutar } = useGuardar();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    ejecutar(() => onGuardar(datos), onClose);
  }

  return (
    <div className={styles.overlay}>
      <form className={styles.modal} onSubmit={enviar} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className={styles.modalCabecera}>
          <div>
            <h2 className={styles.modalTitulo}>{titulo}</h2>
            {subtitulo && <p className={styles.modalSub}>{subtitulo}</p>}
          </div>
          <button type="button" className={styles.cerrar} onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className={styles.modalCuerpo}>
          {children}
          {error && (
            <p role="alert" className={`${styles.error} ${styles.ancho}`}>
              {error}
            </p>
          )}
        </div>
        <div className={styles.modalPie}>
          <button type="button" className={`${styles.boton} ${styles.secundario}`} onClick={onClose} disabled={pendiente}>
            Cancelar
          </button>
          <button type="submit" className={`${styles.boton} ${styles.primario}`} disabled={pendiente}>
            {pendiente ? "Guardando..." : textoGuardar}
          </button>
        </div>
      </form>
    </div>
  );
}

export const texto = (datos: FormData, nombre: string) => String(datos.get(nombre) ?? "").trim();
export const entero = (datos: FormData, nombre: string) => Math.max(0, Math.floor(Number(datos.get(nombre)) || 0));
