"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FileText, FolderOpen } from "lucide-react";
import styles from "./selectorImagen.module.css";

interface SelectorImagenProps {
  etiqueta: string;
  name?: string;
  ayuda?: string;
  textoBoton?: string;
  vistaLateral?: boolean;
  obligatorio?: boolean;
  deshabilitado?: boolean;
  permitePdf?: boolean;
  limiteMb: number;
  onArchivo?: (archivo: File | null) => void;
}

const FORMATOS_IMAGEN = ["image/png", "image/jpeg", "image/webp"];

export function SelectorImagen({
  etiqueta, name, ayuda, textoBoton, vistaLateral = false, obligatorio, deshabilitado, permitePdf, limiteMb, onArchivo,
}: SelectorImagenProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const [guardada, setGuardada] = useState<string | null>(null);
  const archivoActual = useRef<File | null>(null);
  const esImagen = Boolean(archivo && FORMATOS_IMAGEN.includes(archivo.type));
  const permitido = Boolean(archivo?.size && archivo.size <= limiteMb * 1024 * 1024 &&
    (esImagen || (permitePdf && archivo.type === "application/pdf")));

  useEffect(() => {
    if (miniatura) return () => URL.revokeObjectURL(miniatura);
  }, [miniatura]);

  useEffect(() => {
    const formulario = input.current?.form;
    // El formulario se reinicia solo después de guardar, así que un archivo elegido se da por guardado.
    const reiniciar = () => {
      setGuardada(archivoActual.current?.name ?? null);
      archivoActual.current = null;
      setArchivo(null);
      setMiniatura(null);
      onArchivo?.(null);
    };
    formulario?.addEventListener("reset", reiniciar);
    return () => formulario?.removeEventListener("reset", reiniciar);
  }, [onArchivo]);

  function quitar() {
    if (input.current) input.current.value = "";
    archivoActual.current = null;
    setArchivo(null);
    setMiniatura(null);
    onArchivo?.(null);
  }

  const campoArchivo = (
    <input
      ref={input}
      id={id}
      name={name}
      type="file"
      accept={permitePdf ? [...FORMATOS_IMAGEN, "application/pdf"].join(",") : FORMATOS_IMAGEN.join(",")}
      required={obligatorio}
      disabled={deshabilitado}
      tabIndex={textoBoton ? -1 : undefined}
      aria-describedby={ayuda ? `${id}-ayuda` : undefined}
      onChange={(evento) => {
        const elegido = evento.currentTarget.files?.[0] ?? null;
        setArchivo(elegido);
        archivoActual.current = elegido;
        setGuardada(null);
        const puedePrevisualizar = elegido?.size && elegido.size <= limiteMb * 1024 * 1024 &&
          FORMATOS_IMAGEN.includes(elegido.type);
        setMiniatura(puedePrevisualizar ? URL.createObjectURL(elegido) : null);
        onArchivo?.(elegido);
      }}
      className={textoBoton ? styles.archivoOculto : styles.archivo}
    />
  );

  return (
    <div className={styles.selector}>
      <label htmlFor={id} className={styles.etiqueta}>{etiqueta}</label>
      <div className={vistaLateral ? styles.filaArchivo : styles.columnaArchivo}>
        {textoBoton ? (
          <div className={styles.controlArchivo}>
            {campoArchivo}
            <button
              type="button"
              className={styles.elegirArchivo}
              disabled={deshabilitado}
              aria-describedby={ayuda ? `${id}-ayuda` : undefined}
              onClick={() => input.current?.click()}
            >
              <FolderOpen size={17} aria-hidden="true" />
              {archivo ? "Cambiar archivo" : textoBoton}
            </button>
          </div>
        ) : campoArchivo}
        {!archivo && guardada && (
          <small className={styles.ayuda} role="status">Guardada: {guardada}</small>
        )}
        {archivo && (
          <div className={styles.vista}>
            {permitido && miniatura ? (
              // La miniatura usa una URL local que no necesita optimización.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={miniatura} alt="" className={styles.miniatura} onError={() => setMiniatura(null)} />
            ) : (
              <span className={styles.icono}><FileText size={18} aria-hidden="true" /></span>
            )}
            <div className={styles.datos}>
              <strong className={styles.nombre} title={vistaLateral ? archivo.name : undefined}>{archivo.name}</strong>
              <small className={permitido ? styles.ayuda : styles.error} role="status">
                {permitido ? "Lista para subir" : `Revisa el formato y el límite de ${limiteMb} MB.`}
              </small>
            </div>
            <button type="button" className={styles.quitar} onClick={quitar} disabled={deshabilitado}>Quitar</button>
          </div>
        )}
      </div>
      {ayuda && <small id={`${id}-ayuda`} className={styles.ayuda}>{ayuda}</small>}
    </div>
  );
}
