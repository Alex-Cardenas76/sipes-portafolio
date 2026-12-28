"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, Send, Trash2 } from "lucide-react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import {
  actionAnularConfirmacion,
  actionEmitirConfirmacion,
  actionFirmarConfirmacion,
  actionObtenerPdfConfirmacion,
  actionRechazarConfirmacion,
} from "../actions/confirmaciones.actions";
import type { Confirmacion, DocumentoConfirmacion, FirmarConfirmacion } from "../api/confirmaciones.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import { AceptarConfirmacionModal } from "./AceptarConfirmacionModal";
import styles from "./comercial.module.css";

const ETIQUETA_EVIDENCIA = { PDF: "PDF", IMAGEN: "Imagen" } as const;

type Panel = "aceptar" | "rechazar" | "anular" | null;

interface AccionesConfirmacionProps {
  pedidoId: string;
  confirmacion: Confirmacion;
  bloqueado: boolean;
  documento?: DocumentoConfirmacion | null;
  contacto: { nombre: string; telefono: string };
  puedeGestionar: boolean;
}

export function AccionesConfirmacion({ pedidoId, confirmacion, bloqueado, documento, contacto, puedeGestionar }: AccionesConfirmacionProps) {
  const { error, pendiente, ejecutar, abrirArchivo, mostrarError } = useAccionComercial();
  const [panel, setPanel] = useState<Panel>(null);
  const [motivo, setMotivo] = useState("");
  const [generando, setGenerando] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [reconstruyendo, setReconstruyendo] = useState(false);
  const router = useRouter();

  const { estado } = confirmacion;
  const editable = !bloqueado && puedeGestionar;
  const puedeEmitir = editable && estado === "BORRADOR";
  const puedeAceptar = editable && (estado === "GENERADA" || estado === "ENVIADA");
  const puedeRechazar = puedeAceptar;
  const puedeAnular = editable && (estado === "BORRADOR" || estado === "GENERADA" || estado === "ENVIADA");

  function abrirPanel(siguiente: Panel) {
    mostrarError(null);
    setMotivo("");
    setPanel(siguiente);
  }

  function cerrarPanel() {
    setPanel(null);
    setMotivo("");
    mostrarError(null);
  }

  async function emitir() {
    if (!documento) return;
    mostrarError(null);
    setGenerando(true);
    try {
      const { generarPdfConfirmacion } = await import("../pdf/generarPdf");
      const blob = await generarPdfConfirmacion(documento, "emision");
      const datos = new FormData();
      datos.set("pdf", new File([blob], `Confirmacion-${documento.codigoPedido}-v${documento.version}.pdf`, { type: "application/pdf" }));
      const resultado = await actionEmitirConfirmacion(pedidoId, confirmacion.id, datos);
      if (resultado.sesionExpirada) {
        router.push(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        mostrarError(resultado.error ?? "No se pudo emitir la confirmación.");
        return;
      }
      router.refresh();
    } catch (e) {
      mostrarError(e instanceof Error ? `No se pudo generar el PDF: ${e.message}` : "No se pudo generar el PDF.");
    } finally {
      setGenerando(false);
    }
  }

  async function aceptar(datos: FirmarConfirmacion | FormData) {
    mostrarError(null);
    setGenerando(true);
    try {
      const resultado = await actionFirmarConfirmacion(pedidoId, confirmacion.id, datos);
      if (resultado.sesionExpirada) {
        router.push(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        mostrarError(resultado.error ?? "No se pudo registrar la aceptación de la confirmación.");
        return;
      }
      setPanel(null);
      router.refresh();
    } finally {
      setGenerando(false);
    }
  }

  function enviarMotivo(evento: FormEvent<HTMLFormElement>, tipo: "rechazar" | "anular") {
    evento.preventDefault();
    const texto = motivo.trim();
    if (texto.length < 5) {
      mostrarError("Escribe un motivo de al menos 5 caracteres.");
      return;
    }
    const accion = tipo === "rechazar" ? actionRechazarConfirmacion : actionAnularConfirmacion;
    ejecutar(() => accion(pedidoId, confirmacion.id, { motivo: texto }), cerrarPanel);
  }

  async function descargarPdf() {
    setDescargando(true);
    mostrarError(null);
    try {
      const respuesta = await fetch(`/confirmaciones/${encodeURIComponent(confirmacion.id)}/descargar`, { cache: "no-store" });
      if (respuesta.redirected || respuesta.status === 401) {
        router.push(RUTA_SESION_EXPIRADA);
        return;
      }
      let archivo: Blob;
      let esCopia = false;
      if (respuesta.ok) {
        archivo = await respuesta.blob();
      } else {
        const detalle = await respuesta.json().catch(() => null);
        if (detalle?.code !== "PDF_INCOMPLETO" || !documento) {
          mostrarError(detalle?.message ?? "No se pudo descargar el PDF de la confirmación.");
          return;
        }
        setReconstruyendo(true);
        const { generarPdfConfirmacion } = await import("../pdf/generarPdf");
        archivo = await generarPdfConfirmacion(documento);
        esCopia = true;
      }
      const url = URL.createObjectURL(archivo);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = documento
        ? `Confirmacion-${documento.codigoPedido}-v${confirmacion.version}${esCopia ? "-copia" : ""}.pdf`
        : `Confirmacion-v${confirmacion.version}.pdf`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      mostrarError("No se pudo descargar el PDF de la confirmación. Intenta de nuevo.");
    } finally {
      setReconstruyendo(false);
      setDescargando(false);
    }
  }

  return (
    <section className={styles.section}>
      {error && panel !== "aceptar" && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {puedeEmitir && confirmacion.reemplazaAId && (
        <div className={styles.warning}>Al emitir esta confirmación reemplaza a la anterior. Lo ya pagado cuenta y habrá que registrar una nueva aceptación.</div>
      )}
      {puedeEmitir && !documento && <div className={styles.warning}>No se puede emitir: no se cargaron los datos del documento.</div>}

      {confirmacion.tienePdfFirmado && (
        <p className={styles.badge}>Evidencia guardada{confirmacion.tipoEvidencia ? `: ${ETIQUETA_EVIDENCIA[confirmacion.tipoEvidencia]}` : ""}</p>
      )}
      <div className={styles.actions}>
        {puedeEmitir && (
          <button type="button" className={styles.button} disabled={pendiente || generando || !documento} onClick={emitir}>
            <Send size={16} /> {generando ? "Generando PDF…" : "Emitir confirmación"}
          </button>
        )}
        {puedeAceptar && (
          <button type="button" className={styles.button} disabled={pendiente} onClick={() => abrirPanel("aceptar")}>
            Registrar aceptación
          </button>
        )}
        {puedeRechazar && (
          <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={() => abrirPanel("rechazar")}>
            Rechazar
          </button>
        )}
        {puedeAnular && (
          <button type="button" className={styles.dangerButton} disabled={pendiente} onClick={() => abrirPanel("anular")}>
            <Trash2 size={16} /> Anular
          </button>
        )}
        {confirmacion.tienePdf && (
          <button
            type="button"
            className={styles.buttonSecondary}
            disabled={pendiente || descargando}
            onClick={descargarPdf}
          >
            <Download size={16} aria-hidden="true" /> {reconstruyendo ? "Generando copia…" : descargando ? "Descargando…" : "Descargar PDF"}
          </button>
        )}
        {confirmacion.tienePdfFirmado && (
          <button
            type="button"
            className={styles.buttonSecondary}
            disabled={pendiente}
            onClick={() => abrirArchivo(() => actionObtenerPdfConfirmacion(confirmacion.id, true))}
          >
            Ver evidencia de aceptación{confirmacion.tipoEvidencia ? ` (${ETIQUETA_EVIDENCIA[confirmacion.tipoEvidencia]})` : ""}
          </button>
        )}
      </div>

      {panel === "aceptar" && (
        <AceptarConfirmacionModal
          contacto={contacto}
          emitidaEn={confirmacion.emitidaEn}
          pendiente={pendiente || generando}
          error={error}
          onError={mostrarError}
          onCancelar={cerrarPanel}
          onAceptar={aceptar}
        />
      )}

      {(panel === "rechazar" || panel === "anular") && (
        <form className={styles.form} onSubmit={(evento) => enviarMotivo(evento, panel)}>
          <div className={styles.field}>
            <label htmlFor="motivo-confirmacion">{panel === "rechazar" ? "Motivo del rechazo" : "Motivo de la anulación"}</label>
            <textarea id="motivo-confirmacion" className={styles.input} rows={3} value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
          </div>
          <div className={styles.actions}>
            <button type="submit" className={panel === "anular" ? styles.dangerButton : styles.button} disabled={pendiente}>
              {pendiente ? "Guardando..." : panel === "rechazar" ? "Rechazar confirmación" : "Anular confirmación"}
            </button>
            <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={cerrarPanel}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
