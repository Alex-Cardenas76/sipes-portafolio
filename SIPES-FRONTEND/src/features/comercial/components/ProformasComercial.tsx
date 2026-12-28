import Link from "next/link";
import { Eye } from "lucide-react";
import type { Proforma } from "../api/comercial.api";
import { ETIQUETA_ESTADO_DOCUMENTO } from "../utils/aceptacion";
import { GenerarDocumento } from "./GenerarDocumento";
import styles from "./comercial.module.css";

interface ProformasComercialProps {
  pedidoId: string;
  proformas: Proforma[];
  bloqueado: boolean;
  costosConfirmados: boolean;
}

export function ProformasComercial({ pedidoId, proformas, bloqueado, costosConfirmados }: ProformasComercialProps) {
  const vigente = proformas.find((item) => item.estado === "GENERADA" || item.estado === "ENVIADA") ?? null;
  const borrador = proformas.find((item) => item.estado === "BORRADOR") ?? null;

  return (
    <section className={`${styles.section} ${styles.panelSeccion}`}>
      <div className={styles.cabeceraSeccion}>
        <h2 className={styles.sectionTitle}>
          Proformas (opcional) <span className={styles.badge}>{proformas.length}</span>
        </h2>
        {!bloqueado && !borrador && (
          <GenerarDocumento
            pedidoId={pedidoId}
            tipo="proforma"
            costosConfirmados={costosConfirmados}
            reemplazaA={vigente ? { id: vigente.id, version: vigente.version } : null}
          />
        )}
      </div>
      <p className={styles.hint}>
        Genera una proforma solo si el cliente la pide. Usa los mismos costos confirmados que la confirmación, no requiere firma y no condiciona los pagos ni el avance del pedido.
      </p>
      <div className={styles.tableWrap}>
        {proformas.length === 0 ? (
          <p className={styles.empty}>Todavía no hay proformas.</p>
        ) : (
          <table className={`${styles.table} ${styles.tablaApilable}`}>
            <thead>
              <tr>
                <th>Versión</th>
                <th>Estado</th>
                <th>Subtotal</th>
                <th>Adelanto</th>
                <th>Creada</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {proformas.map((proforma) => (
                <tr key={proforma.id}>
                  <td data-label="Versión">V{proforma.version}</td>
                  <td data-label="Estado">
                    <span className={styles.badge}>{ETIQUETA_ESTADO_DOCUMENTO[proforma.estado]}</span>
                  </td>
                  <td data-label="Subtotal">S/ {proforma.subtotal}</td>
                  <td data-label="Adelanto">{proforma.porcentajeAdelanto}%</td>
                  <td data-label="Creada">{new Date(proforma.creadoEn).toLocaleString("es-PE")}</td>
                  <td>
                    <Link className={styles.link} href={`/pedidos/${pedidoId}/comercial/proformas/${proforma.id}`}>
                      <Eye size={16} aria-hidden="true" /> Ver detalle
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
