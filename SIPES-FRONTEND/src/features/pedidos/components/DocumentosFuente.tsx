"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { RUTA_SESION_EXPIRADA, type ResultadoAccion } from "@/lib/api/resultado";
import { formatDateTime } from "@/lib/format/date";
import { actionObtenerUrlDocumento, actionSubirDocumentoFuente } from "../actions/documentos.actions";
import type { DocumentoFuente } from "../api/documentos.api";
import styles from "./documentosFuente.module.css";

const EXTENSIONES_ACEPTADAS = ".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp";
const TAMANO_MAXIMO_BYTES = 20 * 1024 * 1024;

const ETIQUETA_TIPO: Record<DocumentoFuente["tipo"], string> = {
  PDF: "PDF",
  EXCEL: "Excel",
  IMAGEN: "Imagen",
  OTRO: "Otro",
};

interface DocumentosFuenteProps {
  pedidoId: string;
  documentos: DocumentoFuente[];
  puedeSubir: boolean;
  error?: string | null;
}

export function DocumentosFuente({ pedidoId, documentos, puedeSubir, error }: DocumentosFuenteProps) {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  function manejarResultado(resultado: ResultadoAccion<unknown>) {
    if (resultado.sesionExpirada) {
      router.replace(RUTA_SESION_EXPIRADA);
      return false;
    }
    if (!resultado.ok) {
      setErrorAccion(resultado.error ?? "No se pudo completar la acción.");
      return false;
    }
    return true;
  }

  function subir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorAccion(null);

    const datos = new FormData(evento.currentTarget);
    const archivo = datos.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) {
      setErrorAccion("Selecciona un archivo.");
      return;
    }
    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      setErrorAccion("El archivo supera el máximo de 20 MB.");
      return;
    }

    iniciarTransicion(async () => {
      const resultado = await actionSubirDocumentoFuente(pedidoId, datos);
      if (manejarResultado(resultado)) formulario.current?.reset();
    });
  }

  function descargar(documentoId: string) {
    setErrorAccion(null);
    iniciarTransicion(async () => {
      const resultado = await actionObtenerUrlDocumento(pedidoId, documentoId);
      if (manejarResultado(resultado) && resultado.data) {
        window.open(resultado.data, "_blank", "noopener,noreferrer");
      }
    });
  }

  return (
    <section className={styles.seccion}>
      <h2 className={styles.titulo}>Documentos fuente</h2>
      <p className={styles.ayuda}>
        Archivos que entrega el cliente como base de la lista: PDF, Excel, CSV o imágenes de hasta 20 MB.
      </p>

      {(error || errorAccion) && (
        <div className={styles.error} role="alert">
          {error ?? errorAccion}
        </div>
      )}

      {puedeSubir && (
        <form ref={formulario} onSubmit={subir} className={styles.formulario}>
          <input
            type="file"
            name="archivo"
            accept={EXTENSIONES_ACEPTADAS}
            className={styles.archivo}
            aria-label="Documento fuente"
            required
          />
          <button type="submit" className={styles.boton} disabled={pendiente}>
            {pendiente ? "Subiendo..." : "Subir documento"}
          </button>
        </form>
      )}

      {documentos.length === 0 ? (
        <p className={styles.vacio}>Todavía no hay documentos.</p>
      ) : (
        <ul className={styles.lista}>
          {documentos.map((documento) => (
            <li key={documento.id} className={styles.item}>
              <div className={styles.datos}>
                <strong className={styles.nombre}>{documento.nombreOriginal}</strong>
                <span className={styles.meta} suppressHydrationWarning>
                  {ETIQUETA_TIPO[documento.tipo]} · {documento.guardadoPorNombre ?? "Sin autor"} ·{" "}
                  {formatDateTime(documento.guardadoEn)}
                </span>
                <span className={styles.meta}>
                  {documento.mimeType ?? "Tipo no informado"}
                </span>
                {documento.nota && <span className={styles.meta}>Nota: {documento.nota}</span>}
              </div>
              <button
                type="button"
                className={styles.boton}
                disabled={pendiente}
                onClick={() => descargar(documento.id)}
              >
                Descargar
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
