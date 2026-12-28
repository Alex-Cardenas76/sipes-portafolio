import { Banknote, CircleDollarSign, FileCheck2, Percent, ShoppingCart, Wallet } from "lucide-react";
import type { Pago, Proforma, ResumenComercial } from "../api/comercial.api";
import type { Confirmacion } from "../api/confirmaciones.api";
import type { Costos } from "../api/costos.api";
import { costosVigentes } from "../utils/costos";
import { ETIQUETA_ESTADO_DOCUMENTO } from "../utils/aceptacion";
import { ConfirmacionesComercial } from "./ConfirmacionesComercial";
import { CostosPedido } from "./CostosPedido";
import { PagosComercial } from "./PagosComercial";
import { PestanasComercial } from "./PestanasComercial";
import { ProformasComercial } from "./ProformasComercial";
import styles from "./comercial.module.css";

interface ComercialViewProps {
  pedidoId: string;
  pedidoCodigo: string;
  resumen: ResumenComercial | null;
  confirmaciones: Confirmacion[];
  proformas: Proforma[];
  pagos: Pago[];
  historialCostos: Costos[];
  errores?: string[];
}

export function ComercialView({ pedidoId, pedidoCodigo, resumen, confirmaciones, proformas, pagos, historialCostos, errores = [] }: ComercialViewProps) {
  const bloqueado = Boolean(resumen?.comercialCerrado);
  const confirmacionActiva = resumen?.confirmacionActiva ?? null;
  const vigente = costosVigentes(historialCostos);
  const costosConfirmados = vigente?.estado === "CONFIRMADO";

  return (
    <div className={`${styles.container} ${styles.panelComercial}`}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Cotización y pagos</h1>
          <p className={styles.subtitle}>Pedido {pedidoCodigo}</p>
        </div>
        {bloqueado && <span className={styles.badge}>Comercial cerrado</span>}
      </header>

      {errores.map((error) => (
        <div className={styles.error} role="alert" key={error}>
          {error}
        </div>
      ))}

      <section className={styles.summary}>
        <div className={styles.card}>
          <FileCheck2 aria-hidden="true" />
          <span className={styles.label}>Confirmación activa</span>
          <span className={styles.value}>
            {confirmacionActiva ? `V${confirmacionActiva.version} · ${ETIQUETA_ESTADO_DOCUMENTO[confirmacionActiva.estado]}` : "Sin confirmación"}
          </span>
        </div>
        <div className={styles.card}>
          <ShoppingCart aria-hidden="true" />
          <span className={styles.label}>Total</span>
          <span className={styles.value}>{vigente ? `S/ ${vigente.subtotal}` : "—"}</span>
        </div>
        <div className={styles.card}>
          <Percent aria-hidden="true" />
          <span className={styles.label}>Adelanto requerido</span>
          <span className={styles.value}>{resumen?.adelantoRequerido == null ? "—" : `S/ ${resumen.adelantoRequerido}`}</span>
        </div>
        <div className={styles.card}>
          <Banknote aria-hidden="true" />
          <span className={styles.label}>Adelanto pendiente</span>
          <span className={styles.value}>{resumen?.adelantoPendiente == null ? "—" : `S/ ${resumen.adelantoPendiente}`}</span>
        </div>
        <div className={styles.card}>
          <Wallet aria-hidden="true" />
          <span className={styles.label}>Pagado</span>
          <span className={styles.value}>{resumen ? `S/ ${resumen.pagado}` : "—"}</span>
        </div>
        <div className={styles.card}>
          <CircleDollarSign aria-hidden="true" />
          <span className={styles.label}>Saldo</span>
          <span className={styles.value}>{resumen?.saldo == null ? "—" : `S/ ${resumen.saldo}`}</span>
        </div>
      </section>

      <PestanasComercial
        totalCostos={historialCostos.length}
        totalConfirmaciones={confirmaciones.length}
        totalPagos={pagos.length}
        totalProformas={proformas.length}
        costosRequierenRevision={Boolean(vigente?.requiereRevision)}
        pagosRequierenConfirmacion={!bloqueado && confirmacionActiva?.estado !== "FIRMADA"}
        costosContenido={<CostosPedido pedidoId={pedidoId} vigente={vigente} historial={historialCostos} bloqueado={bloqueado} />}
        confirmacionContenido={
          <ConfirmacionesComercial pedidoId={pedidoId} confirmaciones={confirmaciones} bloqueado={bloqueado} costosConfirmados={costosConfirmados} />
        }
        pagosContenido={<PagosComercial pedidoId={pedidoId} pagos={pagos} resumen={resumen} bloqueado={bloqueado} />}
        proformasContenido={<ProformasComercial pedidoId={pedidoId} proformas={proformas} bloqueado={bloqueado} costosConfirmados={costosConfirmados} />}
      />
    </div>
  );
}
