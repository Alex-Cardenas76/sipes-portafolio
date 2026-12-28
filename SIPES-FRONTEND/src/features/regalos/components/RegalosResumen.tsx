import { Gift } from "lucide-react";
import type { ResumenRegalo } from "../api/regalos.api";
import { ETIQUETA_TIPO_REGALO } from "../utils/regalos";
import styles from "./regalos.module.css";

interface RegalosResumenProps {
  regalo: ResumenRegalo | null;
}

export function RegalosResumen({ regalo }: RegalosResumenProps) {
  return (
    <section className={styles.panel}>
      <div className={styles.cabecera}>
        <h2 className={styles.titulo}>Regalos acordados</h2>
        <Gift size={20} aria-hidden="true" />
      </div>
      {!regalo || regalo.acordados.length === 0 ? (
        <p className={styles.vacio}>Este pedido no tiene regalos acordados.</p>
      ) : (
        <>
          <ul className={styles.lista}>
            {regalo.acordados.map((acordado) => (
              <li key={acordado.tipo}>
                <span>{ETIQUETA_TIPO_REGALO[acordado.tipo]}</span>
                <strong>{acordado.cantidad}</strong>
              </li>
            ))}
          </ul>
          <p className={styles.nota}>
            Camisetas de regalo registradas en la Lista: {regalo.camisetasRegistradas}. Máximo permitido: {regalo.maximo}.
          </p>
        </>
      )}
    </section>
  );
}
