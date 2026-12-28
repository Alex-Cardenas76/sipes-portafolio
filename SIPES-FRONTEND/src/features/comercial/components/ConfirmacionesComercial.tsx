import Link from "next/link";
import { Eye } from "lucide-react";
import type { Confirmacion } from "../api/confirmaciones.api";
import { aceptanteDe, canalDe, ETIQUETA_ESTADO_DOCUMENTO, fechaCorta } from "../utils/aceptacion";
import { GenerarDocumento } from "./GenerarDocumento";
import styles from "./comercial.module.css";

interface ConfirmacionesComercialProps {
  pedidoId: string;
  confirmaciones: Confirmacion[];
  bloqueado: boolean;
  costosConfirmados: boolean;
}

export function ConfirmacionesComercial({ pedidoId, confirmaciones, bloqueado, costosConfirmados }: ConfirmacionesComercialProps) {
  const vigente = confirmaciones.find((item) => item.estado === "GENERADA" || item.estado === "ENVIADA" || item.estado === "FIRMADA") ?? null;
  const borrador = confirmaciones.find((item) => item.estado === "BORRADOR") ?? null;

  return (
    <section className={`${styles.section} ${styles.panelSeccion}`}>
      <div className={styles.cabeceraSeccion}>
        <h2 className={styles.sectionTitle}>
          Confirmación del pedido <span className={styles.badge}>{confirmaciones.length}</span>
        </h2>
        {!bloqueado && !borrador && (
          <GenerarDocumento
            pedidoId={pedidoId}
            tipo="confirmacion"
            costosConfirmados={costosConfirmados}
            reemplazaA={vigente ? { id: vigente.id, version: vigente.version } : null}
          />
        )}
      </div>
      <p className={styles.hint}>
        Es el documento que el cliente acepta. Usa los costos confirmados del pedido. Los pagos y el adelanto se apoyan en la confirmación aceptada.
      </p>

      <div className={styles.tableWrap}>
        {confirmaciones.length === 0 ? (
          <p className={styles.empty}>Todavía no hay confirmaciones. Confirma los costos y genera la primera.</p>
        ) : (
          <table className={`${styles.table} ${styles.tablaApilable}`}>
            <thead>
              <tr>
                <th>Versión</th>
                <th>Estado</th>
                <th>Total</th>
                <th>Adelanto exigido</th>
                <th>Aceptada por</th>
                <th>Aceptación</th>
                <th>Creada</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {confirmaciones.map((confirmacion) => {
                const aceptada = confirmacion.estado === "FIRMADA";
                return (
                  <tr key={confirmacion.id}>
                    <td data-label="Versión">V{confirmacion.version}</td>
                    <td data-label="Estado">
                      <span className={styles.badge}>{ETIQUETA_ESTADO_DOCUMENTO[confirmacion.estado]}</span>
                    </td>
                    <td data-label="Total">S/ {confirmacion.subtotal}</td>
                    <td data-label="Adelanto exigido">S/ {confirmacion.adelantoExigido}</td>
                    <td data-label="Aceptada por">{aceptada ? aceptanteDe(confirmacion) : "—"}</td>
                    <td data-label="Aceptación">{aceptada ? `${fechaCorta(confirmacion.fechaAceptacion)} · ${canalDe(confirmacion)}` : "—"}</td>
                    <td data-label="Creada">{new Date(confirmacion.creadoEn).toLocaleString("es-PE")}</td>
                    <td>
                      <Link className={styles.link} href={`/pedidos/${pedidoId}/comercial/confirmaciones/${confirmacion.id}`}>
                        <Eye size={16} aria-hidden="true" /> Ver detalle
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
