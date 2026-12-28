"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { Send, Trash2 } from "lucide-react";
import {
  actionAnularProforma,
  actionEmitirProforma,
  actionEnviarProforma,
  actionObtenerPdfProforma,
  actionRechazarProforma,
} from "../actions/comercial.actions";
import type { Proforma } from "../api/comercial.api";
import type { DocumentoProforma } from "../api/documento-proforma";
import { useAccionComercial } from "../hooks/useAccionComercial";
import styles from "./comercial.module.css";

const ESTADOS_ANULABLES: Proforma["estado"][] = ["BORRADOR", "GENERADA", "ENVIADA"];

type Panel = "rechazar" | "anular" | null;

interface AccionesProformaProps {
  pedidoId: string;
  proforma: Proforma;
  bloqueado: boolean;
  /** Datos para armar el PDF que se adjunta al emitir. Sin ellos no se puede emitir. */
  documento?: DocumentoProforma | null;
}

export function AccionesProforma({ pedidoId, proforma, bloqueado, documento }: AccionesProformaProps) {
  const { error, pendiente, ejecutar, abrirArchivo, mostrarError } = useAccionComercial();
  const [panel, setPanel] = useState<Panel>(null);
  const [motivo, setMotivo] = useState("");
  const [generando, setGenerando] = useState(false);
  const router = useRouter();

  const { estado } = proforma;
  const puedeEmitir = estado === "BORRADOR";
  const puedeEnviar = estado === "GENERADA";
  const puedeRechazar = estado === "ENVIADA";
  const puedeAnular = ESTADOS_ANULABLES.includes(estado);
  const hayAccionesDeEstado = !bloqueado && (puedeEmitir || puedeEnviar || puedeRechazar || puedeAnular);

  function abrirPanel(siguiente: Panel) {
    mostrarError(null);
    setMotivo("");
    setPanel(siguiente);
  }

  function cerrarPanel() {
    setPanel(null);
    setMotivo("");
  }

  async function emitir() {
    if (!documento) return;
    mostrarError(null);
    setGenerando(true);
    try {
      const { generarPdfProforma } = await import("../pdf/generarPdf");
      let numero = documento.numeroCotizacionPropuesto ?? documento.numeroCotizacion;
      // Si otra proforma ya tomó el número, el backend avisa cuál toca: se rehace el PDF una vez con ese.
      for (let intento = 0; intento < 2; intento++) {
        const blob = await generarPdfProforma({ ...documento, numeroCotizacion: numero });
        const datos = new FormData();
        datos.set("pdf", new File([blob], `Proforma-${documento.codigoPedido}-v${documento.version}.pdf`, { type: "application/pdf" }));
        // El backend espera el entero como texto ("6"), no "06".
        if (numero) datos.set("numeroCotizacion", String(Number(numero)));
        const resultado = await actionEmitirProforma(pedidoId, proforma.id, datos);
        if (resultado.sesionExpirada) {
          router.push(RUTA_SESION_EXPIRADA);
          return;
        }
        if (resultado.ok) {
          router.refresh();
          return;
        }
        if (resultado.numeroEsperado && resultado.numeroEsperado !== numero && intento === 0) {
          numero = resultado.numeroEsperado;
          continue;
        }
        mostrarError(resultado.error ?? "No se pudo emitir la proforma.");
        return;
      }
    } catch (e) {
      mostrarError(e instanceof Error ? `No se pudo generar el PDF: ${e.message}` : "No se pudo generar el PDF.");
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
    const accion = tipo === "rechazar" ? actionRechazarProforma : actionAnularProforma;
    ejecutar(() => accion(pedidoId, proforma.id, { motivo: texto }), cerrarPanel);
  }

  return (
    <section className={styles.section}>
      {error && <div className={styles.error} role="alert">{error}</div>}
      {puedeEmitir && !bloqueado && proforma.reemplazaAId && <div className={styles.warning}>Al emitir esta proforma, reemplazará la versión vigente indicada. Los pagos registrados se conservarán.</div>}

      {puedeEmitir && !bloqueado && !documento && <div className={styles.warning}>No se puede emitir: no se cargaron los datos del documento.</div>}

      <div className={styles.actions}>
        {puedeEmitir && !bloqueado && (
          <button
            type="button"
            className={styles.button}
            disabled={pendiente || generando || !documento}
            onClick={emitir}
          >
            <Send size={16} /> {generando ? "Generando PDF…" : "Emitir proforma"}
          </button>
        )}
        {puedeEnviar && !bloqueado && (
          <button
            type="button"
            className={styles.button}
            disabled={pendiente}
            onClick={() => ejecutar(() => actionEnviarProforma(pedidoId, proforma.id))}
          >
            Marcar como enviada
          </button>
        )}
        {puedeRechazar && !bloqueado && (
          <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={() => abrirPanel("rechazar")}>
            Rechazar
          </button>
        )}
        {puedeAnular && !bloqueado && (
          <button type="button" className={styles.dangerButton} disabled={pendiente} onClick={() => abrirPanel("anular")}>
            <Trash2 size={16} /> Anular
          </button>
        )}
        {proforma.tienePdf && (
          <button
            type="button"
            className={styles.buttonSecondary}
            disabled={pendiente}
            onClick={() => abrirArchivo(() => actionObtenerPdfProforma(proforma.id))}
          >
            Descargar PDF
          </button>
        )}
      </div>

      {!hayAccionesDeEstado && !proforma.tienePdf && (
        <p className={styles.hint}>Esta proforma no admite más acciones.</p>
      )}

      {(panel === "rechazar" || panel === "anular") && (
        <form className={styles.form} onSubmit={(evento) => enviarMotivo(evento, panel)}>
          <div className={styles.field}>
            <label htmlFor="motivo-proforma">
              {panel === "rechazar" ? "Motivo del rechazo" : "Motivo de la anulación"}
            </label>
            <textarea
              id="motivo-proforma"
              className={styles.input}
              rows={3}
              value={motivo}
              onChange={(evento) => setMotivo(evento.target.value)}
            />
          </div>
          <div className={styles.actions}>
            <button type="submit" className={panel === "anular" ? styles.dangerButton : styles.button} disabled={pendiente}>
              {pendiente ? "Guardando..." : panel === "rechazar" ? "Rechazar proforma" : "Anular proforma"}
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
