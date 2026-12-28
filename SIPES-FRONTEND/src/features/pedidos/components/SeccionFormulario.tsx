import type { ReactNode } from "react";
import styles from "./pedidos.module.css";

interface SeccionFormularioProps {
  titulo: string;
  children: ReactNode;
  /** Si es true la seccion arranca cerrada y se abre con un clic (para datos poco usados). */
  plegable?: boolean;
  /** Mantiene abierta la seccion plegable, por ejemplo cuando uno de sus campos tiene un error. */
  abierta?: boolean;
}

/** Agrupa campos del formulario de pedido bajo un titulo, en dos columnas que pasan a una en pantallas angostas. */
export function SeccionFormulario({ titulo, children, plegable = false, abierta = false }: SeccionFormularioProps) {
  if (plegable) {
    return (
      <details className={styles.seccionForm} open={abierta || undefined}>
        <summary className={styles.seccionTituloPlegable}>{titulo}</summary>
        <div className={styles.rejillaForm}>{children}</div>
      </details>
    );
  }
  return (
    <section className={styles.seccionForm}>
      <h4 className={styles.seccionTitulo}>{titulo}</h4>
      <div className={styles.rejillaForm}>{children}</div>
    </section>
  );
}
