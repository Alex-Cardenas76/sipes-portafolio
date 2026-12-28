"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileArchive, FileText } from "lucide-react";
import { actionGuardarEnlaces } from "../actions/preparacion.actions";
import type { Preparacion } from "../api/preparacion.api";
import { enlaceHttps } from "../utils/enlaceHttps";
import estilos from "./preparacion-partes.module.css";

export function ArchivosPreparacion({ pedidoId, preparacion, editable, verCorel, verZip, cambiosPendientes }: {
  pedidoId: string;
  preparacion: Preparacion;
  editable: boolean;
  verCorel: boolean;
  verZip: boolean;
  cambiosPendientes: (pendiente: boolean) => void;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [error, setError] = useState("");
  const [guardado, setGuardado] = useState(false);
  const corel = enlaceHttps(preparacion.enlaceCorel);
  const zip = enlaceHttps(preparacion.enlaceZipTiff);

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const entradaCorel = String(datos.get("enlaceCorel") ?? "").trim();
    const entradaZip = String(datos.get("enlaceZipTiff") ?? "").trim();
    const enlaceCorel = enlaceHttps(entradaCorel);
    const enlaceZipTiff = enlaceHttps(entradaZip);
    if ((entradaCorel && !enlaceCorel) || (entradaZip && !enlaceZipTiff)) {
      setError("Ingresa enlaces HTTPS válidos y sin credenciales.");
      return;
    }

    setError("");
    setGuardado(false);
    iniciarTransicion(async () => {
      try {
        const resultado = await actionGuardarEnlaces(pedidoId, preparacion.id, { enlaceCorel, enlaceZipTiff });
        if (!resultado.ok) {
          setError(resultado.error ?? "No se pudieron guardar los enlaces.");
          return;
        }
        setGuardado(true);
        cambiosPendientes(false);
        router.refresh();
      } catch {
        setError("No se pudieron guardar los enlaces. Inténtalo de nuevo.");
      }
    });
  }

  if (!verCorel && !verZip) return null;

  return (
    <section className={estilos.archivosPreparacion} aria-label="Enlaces de impresión">
      <h2>Enlaces de impresión</h2>
      {editable ? (
        <form onSubmit={guardar} onChange={(evento) => {
          const datos = new FormData(evento.currentTarget);
          cambiosPendientes(
            String(datos.get("enlaceCorel") ?? "").trim() !== (corel ?? "") ||
            String(datos.get("enlaceZipTiff") ?? "").trim() !== (zip ?? ""),
          );
          setGuardado(false);
        }}>
          <div className={estilos.camposEnlaces}>
            <label>
              <span>Proyecto CorelDRAW <small>Requerido para revisión</small></span>
              <input type="url" name="enlaceCorel" placeholder="https://drive.google.com/…" defaultValue={corel ?? ""} maxLength={2048} disabled={pendiente} />
            </label>
            <label>
              <span>ZIP con TIFF <small>Opcional</small></span>
              <input type="url" name="enlaceZipTiff" placeholder="https://drive.google.com/…" defaultValue={zip ?? ""} maxLength={2048} disabled={pendiente} />
            </label>
          </div>
          <div className={estilos.accionesEnlaces}>
            {guardado && <p role="status" className={estilos.previewLista}>Enlaces guardados</p>}
            <button type="submit" className={estilos.botonAgregar} disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar enlaces"}</button>
          </div>
          {error && <p role="alert" className={estilos.errorFormulario}>{error}</p>}
        </form>
      ) : null}
      <div className={estilos.enlacesGuardados}>
        {verCorel && (corel ? (
          <a className={estilos.botonVista} href={corel} target="_blank" rel="noopener noreferrer">
            <FileText size={16} aria-hidden="true" /> Abrir CorelDRAW <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : !editable && <p>Proyecto CorelDRAW sin enlace registrado.</p>)}
        {verZip && (zip ? (
          <a className={estilos.botonVista} href={zip} target="_blank" rel="noopener noreferrer">
            <FileArchive size={16} aria-hidden="true" /> Abrir ZIP con TIFF <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : !editable && <p>ZIP con TIFF sin enlace registrado.</p>)}
      </div>
    </section>
  );
}
