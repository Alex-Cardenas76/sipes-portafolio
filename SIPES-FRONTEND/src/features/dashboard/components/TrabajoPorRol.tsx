"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { cargarTrabajo } from "../data/cargarTrabajo";
import { PendientesTabla } from "./PendientesTabla";
import { CabeceraDashboard } from "./CabeceraDashboard";
import { enfocarResultados } from "./enfocarResultados";
import styles from "./dashboard.module.css";

export function TrabajoPorRol({ datos, rol, tablero }: {
  datos: Awaited<ReturnType<typeof cargarTrabajo>>;
  rol: string;
  tablero?: { href: string; etiqueta: string };
}) {
  const [filtro, setFiltro] = useState("");
  const resultadosRef = useRef<HTMLElement>(null);
  const filas = datos.filas.filter(({ pendiente }) => !filtro || pendiente.tipo === filtro);
  const titulo = datos.categorias.find(([tipo]) => tipo === filtro)?.[1] ?? "Pedidos del área";

  return (
    <main className={styles.dashboard}>
      <CabeceraDashboard
        rol={rol}
        fecha={datos.hoy}
        descripcion="Consulta el trabajo de tu área."
        accesos={tablero && <Link className={styles.scopeLink} href={tablero.href}>{tablero.etiqueta}</Link>}
      />
      {(datos.error || datos.parcial) && <div className={styles.warning} role="status">La consulta está incompleta. Actualiza para volver a verificar los pedidos.</div>}
      <section aria-labelledby="prioridades-area">
        <h2 id="prioridades-area">Trabajo del área</h2>
        <div className={styles.kpis}>
          {datos.categorias.map(([tipo, etiqueta]) => (
            <button key={tipo} type="button" className={styles.summaryCard} aria-controls="pedidos-del-area" onClick={() => {
              setFiltro(tipo);
              enfocarResultados(resultadosRef.current);
            }}>
              <span className={styles.summaryLabel}>{etiqueta}</span>
              <strong className={styles.summaryValue}>{datos.error || datos.parcial ? "≥ " : ""}{datos.filas.filter(({ pendiente }) => pendiente.tipo === tipo).length}</strong>
              <span className={styles.cardFooter}>Ver pedidos <ArrowRight size={16} aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      </section>
      <section ref={resultadosRef} className={styles.panel} id="pedidos-del-area" aria-labelledby="titulo-pedidos-area" tabIndex={-1}>
        <div className={styles.sectionHeading}>
          <h2 id="titulo-pedidos-area">{titulo}</h2>
          {filtro && <button className={styles.clear} type="button" onClick={() => setFiltro("")}>Ver todos</button>}
        </div>
        <p className={styles.help}>Vencidos primero, luego entregas de hoy y próximas.</p>
        {filas.length ? <PendientesTabla filas={filas} hoy={datos.hoy} /> : (
          <p role="status">{datos.error || datos.parcial ? "No hay coincidencias entre los pedidos verificados." : "No hay pedidos en esta vista."}</p>
        )}
      </section>
    </main>
  );
}
