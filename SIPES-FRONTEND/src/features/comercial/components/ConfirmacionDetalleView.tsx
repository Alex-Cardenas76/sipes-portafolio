import Link from "next/link";
import { Banknote, CalendarCheck, FileText, Link2, Percent, UserCheck } from "lucide-react";
import type { Confirmacion, DocumentoConfirmacion } from "../api/confirmaciones.api";
import { aceptanteDe, canalDe, ETIQUETA_ESTADO_DOCUMENTO, fechaCorta } from "../utils/aceptacion";
import { AccionesConfirmacion } from "./AccionesConfirmacion";
import { ConfirmacionVistaPrevia } from "./ConfirmacionVistaPrevia";
import { TablaItems } from "./TablaItems";
import styles from "./comercial.module.css";

interface ConfirmacionDetalleViewProps {
  pedidoId: string;
  confirmacion: Confirmacion;
  errorResumen?: string | null;
  bloqueado: boolean;
  documento?: DocumentoConfirmacion | null;
  errorDocumento?: string | null;
  contacto: { nombre: string; telefono: string };
  puedeGestionar: boolean;
}

export function ConfirmacionDetalleView({
  pedidoId,
  confirmacion,
  errorResumen,
  bloqueado,
  documento,
  errorDocumento,
  contacto,
  puedeGestionar,
}: ConfirmacionDetalleViewProps) {
  const adelantoDifiere = confirmacion.adelantoExigido !== confirmacion.montoAdelantoRequerido;
  const aceptada = confirmacion.estado === "FIRMADA";

  return (
    <div className={`${styles.container} ${styles.detalleProforma} ${styles.resumenArriba}`}>
      <Link className={styles.back} href={`/pedidos/${pedidoId}/comercial`}>
        ← Volver a la confirmación y los pagos
      </Link>

      <header className={styles.header}>
        <div>
          <div className={styles.detalleTitulo}>
            <h1 className={styles.title}>Confirmación V{confirmacion.version}</h1>
            <span className={styles.badge}>{ETIQUETA_ESTADO_DOCUMENTO[confirmacion.estado]}</span>
          </div>
          <p className={styles.subtitle}>Creada el {new Date(confirmacion.creadoEn).toLocaleString("es-PE")}</p>
        </div>
        <div className={styles.detalleAcciones}>
          <AccionesConfirmacion
            pedidoId={pedidoId}
            confirmacion={confirmacion}
            bloqueado={bloqueado}
            documento={documento}
            contacto={contacto}
            puedeGestionar={puedeGestionar}
          />
        </div>
      </header>

      {errorResumen && (
        <div className={styles.error} role="alert">
          {errorResumen}
        </div>
      )}

      <section className={styles.summary}>
        <div className={styles.card}>
          <FileText aria-hidden="true" />
          <span className={styles.label}>Total</span>
          <span className={styles.value}>S/ {confirmacion.subtotal}</span>
        </div>
        <div className={styles.card}>
          <Percent aria-hidden="true" />
          <span className={styles.label}>Porcentaje de adelanto</span>
          <span className={styles.value}>{confirmacion.porcentajeAdelanto}%</span>
        </div>
        <div className={styles.card}>
          <Banknote aria-hidden="true" />
          <span className={styles.label}>Adelanto del documento</span>
          <span className={styles.value}>S/ {confirmacion.montoAdelantoRequerido}</span>
        </div>
        <div className={styles.card}>
          <Banknote aria-hidden="true" />
          <span className={styles.label}>Adelanto exigido para avanzar</span>
          <span className={styles.value}>S/ {confirmacion.adelantoExigido}</span>
        </div>
        <div className={styles.card}>
          <Link2 aria-hidden="true" />
          <span className={styles.label}>Versiones usadas</span>
          <span className={styles.value}>
            Costos V{confirmacion.costos?.version ?? "—"} · Lista V{confirmacion.cierreLista.numero} · Diseño V{confirmacion.cierreDiseno.numero}
          </span>
        </div>
        {aceptada && (
          <>
            <div className={styles.card}>
              <UserCheck aria-hidden="true" />
              <span className={styles.label}>Aceptada por</span>
              <span className={styles.value}>{aceptanteDe(confirmacion)}</span>
            </div>
            <div className={styles.card}>
              <CalendarCheck aria-hidden="true" />
              <span className={styles.label}>Aceptación</span>
              <span className={styles.value}>
                {fechaCorta(confirmacion.fechaAceptacion)} · {canalDe(confirmacion)}
              </span>
              <span className={styles.hint}>
                Registrada el {confirmacion.confirmadaEn ? new Date(confirmacion.confirmadaEn).toLocaleString("es-PE") : "—"}
              </span>
            </div>
          </>
        )}
      </section>

      {adelantoDifiere && <p className={styles.hint}>El adelanto ya cubierto se conserva; la diferencia es saldo.</p>}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          Ítems de la confirmación <span className={styles.badge}>{confirmacion.items.length}</span>
        </h2>
        <TablaItems items={confirmacion.items} />
      </section>

      {documento ? (
        <ConfirmacionVistaPrevia documento={documento} />
      ) : (
        <div className={styles.warning}>No se pudo cargar el documento para la vista previa{errorDocumento ? `: ${errorDocumento}` : "."}</div>
      )}
    </div>
  );
}
