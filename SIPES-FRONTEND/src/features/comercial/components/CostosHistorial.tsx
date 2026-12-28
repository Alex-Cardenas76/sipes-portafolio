import type { Costos } from "../api/costos.api";
import { ETIQUETA_ESTADO_COSTOS } from "../utils/costos";
import styles from "./comercial.module.css";

interface CostosHistorialProps {
  historial: Costos[];
}

export function CostosHistorial({ historial }: CostosHistorialProps) {
  if (historial.length <= 1) return null;

  return (
    <details className={styles.reemplazoProforma}>
      <summary>Historial de versiones ({historial.length})</summary>
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${styles.tablaApilable}`}>
          <thead>
            <tr>
              <th>Versión</th>
              <th>Estado</th>
              <th>Total</th>
              <th>Adelanto</th>
              <th>Creada por</th>
              <th>Confirmada</th>
            </tr>
          </thead>
          <tbody>
            {historial.map((costos) => (
              <tr key={costos.id}>
                <td data-label="Versión">V{costos.version}</td>
                <td data-label="Estado">
                  <span className={styles.badge}>{ETIQUETA_ESTADO_COSTOS[costos.estado]}</span>
                </td>
                <td data-label="Total">S/ {costos.subtotal}</td>
                <td data-label="Adelanto">
                  {costos.porcentajeAdelanto}% · S/ {costos.montoAdelantoRequerido}
                </td>
                <td data-label="Creada por">{costos.creadoPorNombre ?? "Sistema"}</td>
                <td data-label="Confirmada">
                  {costos.confirmadoEn ? `${new Date(costos.confirmadoEn).toLocaleString("es-PE")} · ${costos.confirmadoPorNombre ?? ""}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
