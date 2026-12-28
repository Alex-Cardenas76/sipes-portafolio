"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowRight, Inbox, Layers3 } from "lucide-react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionTomarPreparacion } from "../actions/notificaciones.actions";
import type { PreparacionDisponible } from "../api/notificaciones.api";
import styles from "./notificaciones.module.css";

export function ColaGeneral({ preparaciones, error }: { preparaciones: PreparacionDisponible[]; error?: string | null }) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  useEffect(() => {
    const intervalo = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60_000);
    return () => window.clearInterval(intervalo);
  }, [router]);

  function tomar(pedidoId: string) {
    setMensaje(null);
    iniciarTransicion(async () => {
      const resultado = await actionTomarPreparacion(pedidoId);
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
      } else if (!resultado.ok) {
        setMensaje(resultado.error ?? "No se pudo tomar la preparación.");
        router.refresh();
      } else {
        window.dispatchEvent(new Event("sipes:notificaciones-actualizadas"));
        router.push(`/pedidos/${encodeURIComponent(pedidoId)}/preparacion`);
        router.refresh();
      }
    });
  }

  return (
    <section className={styles.colaGeneral} aria-labelledby="titulo-cola-general">
      <div className={styles.colaCabecera}>
        <div className={styles.seccionTitulo}>
          <span className={styles.colaIcono}>
            <Layers3 size={21} aria-hidden="true" />
          </span>
          <div>
            <h2 id="titulo-cola-general">General · Preparaciones disponibles</h2>
            <p>Pedidos sin diseñador asignado, disponibles para el equipo de Diseño.</p>
          </div>
        </div>
        <span className={styles.colaContador}>{preparaciones.length >= 200 ? "200+" : preparaciones.length} disponibles</span>
      </div>
      {(error || mensaje) && (
        <p role="alert" className={styles.colaError}>
          {error ?? mensaje}
        </p>
      )}
      {!error && preparaciones.length === 0 ? (
        <div className={styles.colaVacia}>
          <Inbox size={20} aria-hidden="true" />
          <span>No hay preparaciones disponibles por el momento.</span>
        </div>
      ) : (
        <ul className={styles.lista}>
          {preparaciones.map((pedido) => (
            <li key={pedido.id} className={styles.colaItem}>
              <div className={styles.contenido}>
                <strong>{pedido.codigo}</strong>
                <span className={styles.meta}>{pedido.nombreProyecto || "Pedido sin nombre de proyecto"}</span>
              </div>
              <div className={styles.acciones}>
                <Link className={styles.botonSecundario} href={`/pedidos/${encodeURIComponent(pedido.id)}`}>
                  Ver pedido
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button type="button" className={styles.botonTomar} disabled={pendiente} onClick={() => tomar(pedido.id)}>
                  {pendiente ? "Procesando..." : "Tomar preparación"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
