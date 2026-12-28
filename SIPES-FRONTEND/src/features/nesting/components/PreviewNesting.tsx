"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { actionPreviewNesting } from "../actions/nestings.actions";
import styles from "./nesting.module.css";

export function PreviewNesting({ nestingId, disponible }: { nestingId: string; disponible: boolean }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  if (!disponible) return null;

  async function cargar() {
    setError("");
    setCargando(true);
    const resultado = await actionPreviewNesting(nestingId);
    if (!resultado.ok || !resultado.data) setError(resultado.error ?? "No se pudo cargar la vista previa.");
    else setUrl(resultado.data.url);
    setCargando(false);
  }

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitulo}>Vista previa</h2>
      <div>
        <button type="button" className={styles.botonLimpiar} disabled={cargando} onClick={cargar}>
          {cargando ? "Cargando..." : url ? "Actualizar vista previa" : "Ver vista previa"}
        </button>
      </div>
      {url && <img src={url} alt="Vista previa del nesting" className={styles.vistaPrevia} />}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
