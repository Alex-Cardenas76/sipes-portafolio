import Link from "next/link";
import { Banknote, FileText, Link2, Percent } from "lucide-react";
import type { Proforma } from "../api/comercial.api";
import type { DocumentoProforma } from "../api/documento-proforma";
import { ETIQUETA_ESTADO_DOCUMENTO } from "../utils/aceptacion";
import { AccionesProforma } from "./AccionesProforma";
import { ProformaVistaPrevia } from "./ProformaVistaPrevia";
import { TablaItems } from "./TablaItems";
import styles from "./comercial.module.css";

interface ProformaDetalleViewProps {
  pedidoId: string;
  proforma: Proforma;
  errorResumen?: string | null;
  bloqueado: boolean;
  documento?: DocumentoProforma | null;
  errorDocumento?: string | null;
}

export function ProformaDetalleView({ pedidoId, proforma, errorResumen, bloqueado, documento, errorDocumento }: ProformaDetalleViewProps) {
  return (
    <div className={`${styles.container} ${styles.detalleProforma}`}>
      <Link className={styles.back} href={`/pedidos/${pedidoId}/comercial`}>
        ← Cotización y pagos
      </Link>

      <header className={styles.header}>
        <div>
          <div className={styles.detalleTitulo}>
            <h1 className={styles.title}>Proforma V{proforma.version}</h1>
            <span className={styles.badge}>{ETIQUETA_ESTADO_DOCUMENTO[proforma.estado]}</span>
          </div>
          <p className={styles.subtitle}>Creada el {new Date(proforma.creadoEn).toLocaleString("es-PE")}</p>
        </div>
        <div className={styles.detalleAcciones}>
          <AccionesProforma pedidoId={pedidoId} proforma={proforma} bloqueado={bloqueado} documento={documento} />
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
          <span className={styles.label}>Subtotal</span>
          <span className={styles.value}>S/ {proforma.subtotal}</span>
        </div>
        <div className={styles.card}>
          <Percent aria-hidden="true" />
          <span className={styles.label}>Porcentaje de adelanto</span>
          <span className={styles.value}>{proforma.porcentajeAdelanto}%</span>
        </div>
        <div className={styles.card}>
          <Banknote aria-hidden="true" />
          <span className={styles.label}>Adelanto requerido</span>
          <span className={styles.value}>S/ {proforma.montoAdelantoRequerido}</span>
        </div>
        <div className={styles.card}>
          <Link2 aria-hidden="true" />
          <span className={styles.label}>Versiones usadas</span>
          <span className={styles.value}>
            Costos V{proforma.costos?.version ?? "—"} · Lista V{proforma.cierreLista.numero} · Diseño V{proforma.cierreDiseno.numero}
          </span>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          Ítems de la proforma <span className={styles.badge}>{proforma.items.length}</span>
        </h2>
        <TablaItems items={proforma.items} />
      </section>

      {documento ? (
        <ProformaVistaPrevia documento={documento} />
      ) : (
        <div className={styles.warning}>No se pudo cargar el documento para la vista previa{errorDocumento ? `: ${errorDocumento}` : "."}</div>
      )}
    </div>
  );
}
