import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import styles from "./resumenEntrega.module.css";

export interface DatoResumenEntrega {
  etiqueta: string;
  valor: string | null;
}

interface ResumenEntregaProps {
  entregado: boolean;
  fechaEntrega: string | null;
  datos: DatoResumenEntrega[];
  rutaEntrega: string | null;
}

export function ResumenEntrega({ entregado, fechaEntrega, datos, rutaEntrega }: ResumenEntregaProps) {
  return (
    <section className={styles.tarjeta} aria-label="Despacho y liquidación">
      <div className={styles.cabecera}>
        <h2 className={styles.titulo}>{entregado ? "Pedido entregado" : "Despacho y liquidación"}</h2>
        {rutaEntrega && (
          <Link className={styles.enlace} href={rutaEntrega}>
            Abrir Entrega <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <p className={`${styles.estado} ${entregado ? styles.estadoEntregado : styles.estadoPendiente}`}>
        {entregado ? <CheckCircle2 size={16} aria-hidden="true" /> : <Clock size={16} aria-hidden="true" />}
        {entregado ? `Entregado el ${fechaEntrega ?? "—"}` : "Pendiente de confirmar la entrega"}
      </p>
      <dl className={styles.datos}>
        {datos.map((dato) => (
          <div className={styles.dato} key={dato.etiqueta}>
            <dt>{dato.etiqueta}</dt>
            <dd className={dato.valor ? undefined : styles.vacio}>{dato.valor ?? "No registrado"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
