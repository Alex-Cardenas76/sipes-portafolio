"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Factory,
  Flag,
  Layers3,
  Package,
  Play,
  Printer,
  Shirt,
} from "lucide-react";
import { puede } from "@/lib/auth/permisos";
import { formatDateTime } from "@/lib/format/date";
import { ETIQUETA_ESTADO_PEDIDO } from "@/lib/pedidos/estados";
import type { Nesting, ProduccionPedido, ResumenProduccion } from "../api/produccion.api";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionComprobarDistribuciones, actionFinalizarProduccion, actionIniciarProduccion } from "../actions/produccion.actions";
import { ConfirmacionFinalizar, type EstadoDistribuciones } from "./ConfirmacionFinalizar";
import styles from "./produccionPedido.module.css";

export function ProduccionView({
  pedidoId,
  produccion,
  resumen,
  nestings,
  rol,
}: {
  pedidoId: string;
  produccion: ProduccionPedido;
  resumen: ResumenProduccion;
  nestings: Nesting[] | null;
  rol: string | null | undefined;
}) {
  const [error, setError] = useState("");
  const [confirmacion, setConfirmacion] = useState<EstadoDistribuciones | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const router = useRouter();
  const operar = puede(rol, "produccion.operar");
  const control = produccion.control;
  const enCola = produccion.estadoPedido === "COLA_PRODUCCION";
  const enProduccion = produccion.estadoPedido === "EN_PRODUCCION";
  const iniciada = Boolean(control?.iniciadoEn);
  const finalizada = Boolean(control?.finalizadoEn);
  const mensajeEstado = enCola
    ? "El pedido está listo para comenzar su fabricación."
    : enProduccion
      ? "La producción del pedido está en curso."
      : finalizada
        ? "La producción del pedido ha finalizado."
        : produccion.estadoPedido === "CANCELADO"
          ? "El pedido fue cancelado."
          : "La producción todavía no ha comenzado.";
  const piezas = [
    { nombre: "Camisetas", cantidad: resumen.camisetas, icono: Shirt, estilo: styles.azul },
    { nombre: "Shorts", cantidad: resumen.shorts, icono: Layers3, estilo: styles.violeta },
    { nombre: "Pares de medias", cantidad: resumen.paresMedias, icono: Package, estilo: styles.ambar },
    { nombre: "Faldas", cantidad: resumen.faldas, icono: Shirt, estilo: styles.rosa },
  ];

  function ejecutar(accion: "iniciar" | "finalizar") {
    setError("");
    iniciarTransicion(async () => {
      const resultado = accion === "iniciar" ? await actionIniciarProduccion(pedidoId) : await actionFinalizarProduccion(pedidoId);
      if (resultado.sesionExpirada) return router.replace(RUTA_SESION_EXPIRADA);
      setConfirmacion(null);
      if (!resultado.ok) setError(resultado.error ?? "No se pudo actualizar la producción.");
      else location.reload();
    });
  }

  function solicitarFinalizacion() {
    setError("");
    iniciarTransicion(async () => {
      const resultado = await actionComprobarDistribuciones(pedidoId);
      if (resultado.sesionExpirada) return router.replace(RUTA_SESION_EXPIRADA);
      setConfirmacion(!resultado.ok || typeof resultado.data !== "number" ? "desconocido" : resultado.data === 0 ? "sin" : "con");
    });
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Factory size={28} />
        </span>
        <div>
          <h1>Producción</h1>
          <p>Consulta el avance y la fabricación del pedido.</p>
        </div>
      </header>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.overview}>
        <section className={styles.card} aria-labelledby="estado-produccion">
          <h2 id="estado-produccion" className={styles.cardTitle}>
            <CheckCircle2 size={22} /> Estado de producción
          </h2>
          <div className={`${styles.state} ${enCola ? styles.stateReady : enProduccion ? styles.stateActive : ""}`}>
            <span className={styles.stateIcon}>
              {enCola ? <Clock3 size={21} /> : enProduccion ? <Factory size={21} /> : <CheckCircle2 size={21} />}
            </span>
            <div>
              <strong>{ETIQUETA_ESTADO_PEDIDO[produccion.estadoPedido]}</strong>
              <p>{mensajeEstado}</p>
            </div>
          </div>
          <div className={styles.controls}>
            <div className={styles.controlItem}>
              <CalendarDays size={20} />
              <div>
                <span>Inicio</span>
                <strong>{control?.iniciadoEn ? formatDateTime(control.iniciadoEn) : "Sin iniciar"}</strong>
                {control?.iniciadoPor && <small>{control.iniciadoPor.nombre}</small>}
              </div>
            </div>
            <div className={styles.controlItem}>
              <Flag size={20} />
              <div>
                <span>Finalización</span>
                <strong>{control?.finalizadoEn ? formatDateTime(control.finalizadoEn) : "Pendiente"}</strong>
                {control?.finalizadoPor && <small>{control.finalizadoPor.nombre}</small>}
              </div>
            </div>
            {operar && (enCola || enProduccion) && (
              <button
                type="button"
                className={enCola ? styles.primary : styles.finish}
                disabled={pendiente}
                onClick={() => (enCola ? ejecutar("iniciar") : solicitarFinalizacion())}
              >
                {enCola ? <Play size={17} /> : <CheckCircle2 size={17} />}
                {pendiente ? "Procesando…" : enCola ? "Iniciar producción" : "Finalizar producción"}
              </button>
            )}
          </div>
        </section>
        <section className={styles.card} aria-labelledby="avance-produccion">
          <h2 id="avance-produccion" className={styles.cardTitle}>
            Avance registrado
          </h2>
          <p className={styles.progressHint}>Inicio y finalización del trabajo.</p>
          <ol className={styles.timeline}>
            <li className={iniciada ? styles.stepComplete : styles.stepPending}>
              {iniciada ? <CheckCircle2 size={19} /> : <Circle size={19} />}
              <span>{iniciada ? "Producción iniciada" : "Producción sin iniciar"}</span>
            </li>
            <li className={finalizada ? styles.stepComplete : styles.stepPending}>
              {finalizada ? <CheckCircle2 size={19} /> : <Circle size={19} />}
              <span>{finalizada ? "Producción finalizada" : "Finalización pendiente"}</span>
            </li>
          </ol>
        </section>
      </div>
      <section aria-labelledby="resumen-piezas">
        <h2 id="resumen-piezas" className={styles.sectionTitle}>
          <Layers3 size={25} /> Resumen de piezas
        </h2>
        <div className={styles.pieces}>
          {piezas.map(({ nombre, cantidad, icono: Icono, estilo }) => (
            <div className={`${styles.piece} ${estilo}`} key={nombre}>
              <span className={styles.pieceIcon}>
                <Icono size={24} />
              </span>
              <div>
                <span>{nombre}</span>
                <strong>{cantidad}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className={styles.total}>
          <Package size={21} />
          <span>
            Productos registrados: <strong>{resumen.totalPrendas}</strong>
          </span>
          <span className={styles.totalHint}>Un conjunto cuenta como un producto.</span>
        </div>
      </section>
      <section aria-labelledby="distribuciones">
        <h2 id="distribuciones" className={styles.sectionTitle}>
          <Printer size={25} /> Distribuciones de impresión
        </h2>
        {nestings === null ? (
          <div className={styles.empty}>
            <p>No se pudieron cargar las distribuciones del pedido.</p>
          </div>
        ) : nestings.length === 0 ? (
          <div className={styles.vacioCompacto}>
            <Printer size={18} aria-hidden="true" />
            <span>Este pedido todavía no participa en una distribución de impresión.</span>
            {puede(rol, "nesting.escribir") && (
              <Link className={styles.enlaceCompacto} href="/taller/nestings">
                Ver distribuciones <ArrowRight size={14} />
              </Link>
            )}
          </div>
        ) : (
          <div className={styles.nestingList}>
            {nestings.map((nesting) => (
              <Link className={styles.nesting} href={`/taller/nestings/${encodeURIComponent(nesting.id)}`} key={nesting.id}>
                <span className={styles.nestingIcon}>
                  <Printer size={20} />
                </span>
                <span>
                  <strong>{nesting.codigo}</strong>
                  <small>
                    {nesting.telaEtiqueta} · {nesting.anchoImpresionCm} × {nesting.largoTotalCm} cm
                  </small>
                </span>
                <ArrowRight size={17} />
              </Link>
            ))}
          </div>
        )}
      </section>
      <ConfirmacionFinalizar
        estado={confirmacion}
        pendiente={pendiente}
        onClose={() => setConfirmacion(null)}
        onConfirm={() => ejecutar("finalizar")}
      />
    </div>
  );
}
