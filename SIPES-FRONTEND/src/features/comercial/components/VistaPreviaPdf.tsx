"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, FileText } from "lucide-react";
import styles from "./comercial.module.css";

interface VistaPreviaPdfProps {
  generar: () => Promise<Blob>;
  nombreArchivo: string;
  tituloMarco: string;
  ayuda: string;
}

type Estado = { fase: "inicial" } | { fase: "generando" } | { fase: "listo"; url: string } | { fase: "error"; mensaje: string };

export function VistaPreviaPdf({ generar, nombreArchivo, tituloMarco, ayuda }: VistaPreviaPdfProps) {
  const [estado, setEstado] = useState<Estado>({ fase: "inicial" });
  const urlAnterior = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlAnterior.current) URL.revokeObjectURL(urlAnterior.current);
    },
    [],
  );

  async function mostrar() {
    setEstado({ fase: "generando" });
    try {
      const blob = await generar();
      if (urlAnterior.current) URL.revokeObjectURL(urlAnterior.current);
      const url = URL.createObjectURL(blob);
      urlAnterior.current = url;
      setEstado({ fase: "listo", url });
    } catch (error) {
      setEstado({ fase: "error", mensaje: error instanceof Error ? error.message : "No se pudo generar el PDF." });
    }
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>
        <FileText size={18} aria-hidden="true" style={{ verticalAlign: "-3px" }} /> Vista previa del documento
      </h2>
      <p className={styles.hint}>{ayuda}</p>

      <div className={styles.actions}>
        <button type="button" className={styles.button} disabled={estado.fase === "generando"} onClick={mostrar}>
          <Eye size={16} aria-hidden="true" />{" "}
          {estado.fase === "generando" ? "Generando…" : estado.fase === "listo" ? "Actualizar vista previa" : "Ver vista previa"}
        </button>
        {estado.fase === "listo" && (
          <a className={styles.buttonSecondary} href={estado.url} download={nombreArchivo}>
            <Download size={16} aria-hidden="true" /> Descargar PDF
          </a>
        )}
      </div>

      {estado.fase === "error" && (
        <div className={styles.error} role="alert">
          {estado.mensaje}
        </div>
      )}
      {estado.fase === "listo" && <iframe className={styles.vistaMarco} src={estado.url} title={tituloMarco} />}
    </section>
  );
}
