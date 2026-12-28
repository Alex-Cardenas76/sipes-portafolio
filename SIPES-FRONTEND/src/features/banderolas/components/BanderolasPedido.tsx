import { Flag } from "lucide-react";
import type { BanderolasPedido as BanderolasPedidoDatos } from "../api/banderolas.api";
import { BanderolaTarjeta } from "./BanderolaTarjeta";
import styles from "./banderolas.module.css";

interface BanderolasPedidoProps {
  pedidoId: string;
  datos: BanderolasPedidoDatos;
  puedeEditar: boolean;
  puedeVerReferencia: boolean;
  bloqueo: string | null;
}

export function BanderolasPedido({ pedidoId, datos, puedeEditar, puedeVerReferencia, bloqueo }: BanderolasPedidoProps) {
  if (datos.cantidad === 0) return null;

  return (
    <section className={styles.panel}>
      <div className={styles.cabecera}>
        <h2 className={styles.titulo}>Banderolas de regalo</h2>
        <Flag size={20} aria-hidden="true" />
      </div>
      <p className={styles.ayuda}>
        Cada banderola mide {datos.anchoCm} cm de ancho × {datos.altoCm} cm de alto y lleva su propia referencia del cliente. Mientras falte la referencia, Diseño no puede
        preparar esa banderola.
      </p>
      <div className={styles.lista}>
        {datos.banderolas.map((banderola) => (
          <BanderolaTarjeta
            key={banderola.numero}
            pedidoId={pedidoId}
            banderola={banderola}
            puedeEditar={puedeEditar}
            puedeVerReferencia={puedeVerReferencia}
            bloqueo={bloqueo}
          />
        ))}
      </div>
    </section>
  );
}
