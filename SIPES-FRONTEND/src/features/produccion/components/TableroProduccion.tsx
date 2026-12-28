"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardList, Factory, Layers3, Play, Search, Shirt } from "lucide-react";
import { formatDate } from "@/lib/format/date";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import type { PedidoResumen } from "@/features/pedidos/types/pedido";
import type { Preparacion } from "@/features/preparacion/api/preparacion.api";
import { enlaceHttps } from "@/features/preparacion/utils/enlaceHttps";
import type { ProduccionPedido, ResumenProduccion } from "../api/produccion.api";
import { actionComprobarDistribuciones, actionFinalizarProduccion, actionIniciarProduccion } from "../actions/produccion.actions";
import { ConfirmacionFinalizar, type EstadoDistribuciones } from "./ConfirmacionFinalizar";
import styles from "./tableroProduccion.module.css";

const fechaFinalizacion = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "short" });

interface Trabajo {
  pedido: PedidoResumen;
  resumen: ResumenProduccion | null;
  preparacion: Preparacion | null;
  control: ProduccionPedido["control"];
  controlError: string | null;
  error: string | null;
}

export function TableroProduccion({
  trabajos,
  puedeOperar,
  errorCola,
  errorProduccion,
  errorTerminados,
}: {
  trabajos: Trabajo[];
  puedeOperar: boolean;
  errorCola: string | null;
  errorProduccion: string | null;
  errorTerminados: string | null;
}) {
  const [tab, setTab] = useState<"cola" | "produccion" | "terminados">("cola");
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [accionId, setAccionId] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<{ trabajo: Trabajo; estado: EstadoDistribuciones } | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const router = useRouter();
  const cola = trabajos.filter(({ pedido }) => pedido.estado === "COLA_PRODUCCION");
  const enProduccion = trabajos.filter(({ pedido }) => pedido.estado === "EN_PRODUCCION");
  const terminados = trabajos.filter(({ pedido }) => pedido.estado === "LISTO_PARA_ENTREGA" || pedido.estado === "ENTREGADO");
  const consulta = busqueda.trim().toLocaleLowerCase("es");
  const visibles = (tab === "cola" ? cola : tab === "produccion" ? enProduccion : terminados)
    .filter(({ pedido }) =>
      `${pedido.codigo} ${pedido.cliente.nombreFacturacion} ${pedido.nombreProyecto ?? ""}`.toLocaleLowerCase("es").includes(consulta),
    )
    .sort((a, b) =>
      tab === "terminados"
        ? (b.control?.finalizadoEn ?? "").localeCompare(a.control?.finalizadoEn ?? "")
        : (a.pedido.fechaCompromiso ?? "9999").localeCompare(b.pedido.fechaCompromiso ?? "9999"),
    );
  const errorLista = tab === "cola" ? errorCola : tab === "produccion" ? errorProduccion : errorTerminados;

  function ejecutar(trabajo: Trabajo) {
    const iniciando = trabajo.pedido.estado === "COLA_PRODUCCION";
    setError(null);
    setAccionId(trabajo.pedido.id);
    iniciarTransicion(async () => {
      const resultado = await (iniciando ? actionIniciarProduccion(trabajo.pedido.id) : actionFinalizarProduccion(trabajo.pedido.id));
      setAccionId(null);
      if (resultado.sesionExpirada) return router.replace(RUTA_SESION_EXPIRADA);
      setConfirmacion(null);
      if (!resultado.ok) setError(resultado.error ?? "No se pudo actualizar la producción.");
      router.refresh();
    });
  }

  function solicitarFinalizacion(trabajo: Trabajo) {
    setError(null);
    setAccionId(trabajo.pedido.id);
    iniciarTransicion(async () => {
      const resultado = await actionComprobarDistribuciones(trabajo.pedido.id);
      setAccionId(null);
      if (resultado.sesionExpirada) return router.replace(RUTA_SESION_EXPIRADA);
      setConfirmacion({
        trabajo,
        estado: !resultado.ok || typeof resultado.data !== "number" ? "desconocido" : resultado.data === 0 ? "sin" : "con",
      });
    });
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Factory size={25} />
        </span>
        <div>
          <h1>Producción</h1>
          <p>Consulta los pedidos pendientes, en proceso y terminados.</p>
        </div>
      </header>
      <div className={styles.tabs} role="tablist" aria-label="Estado de producción">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "cola"}
          className={tab === "cola" ? styles.activeTab : ""}
          onClick={() => setTab("cola")}
        >
          <ClipboardList size={19} /> En cola <span>{errorCola ? "—" : cola.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "produccion"}
          className={tab === "produccion" ? styles.activeTab : ""}
          onClick={() => setTab("produccion")}
        >
          <Factory size={19} /> En producción <span>{errorProduccion ? "—" : enProduccion.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "terminados"}
          className={tab === "terminados" ? styles.activeTab : ""}
          onClick={() => setTab("terminados")}
        >
          <CheckCircle2 size={19} /> Terminados <span>{errorTerminados ? "—" : terminados.length}</span>
        </button>
      </div>
      <div className={styles.toolbar}>
        <div>
          <h2>{tab === "cola" ? "Pedidos en cola" : tab === "produccion" ? "Pedidos en producción" : "Producción terminada"}</h2>
          <p>
            {tab === "cola"
              ? "Preparaciones aprobadas que esperan el inicio de producción."
              : tab === "produccion"
                ? "Pedidos que el taller ya comenzó a trabajar."
                : "Pedidos listos para entrega y entregados."}
          </p>
        </div>
        <label className={styles.search}>
          <Search size={18} />
          <span className="srOnly">Buscar pedido</span>
          <input value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar código o cliente" />
        </label>
      </div>
      {(error || errorLista) && (
        <p className={styles.error} role="alert">
          {error || errorLista}
        </p>
      )}
      {visibles.length === 0 && !errorLista ? (
        <div className={styles.empty}>
          <span>
            <ClipboardList size={25} />
          </span>
          <strong>
            {consulta
              ? "No hay resultados para la búsqueda"
              : tab === "cola"
                ? "No hay pedidos en cola"
                : tab === "produccion"
                  ? "No hay pedidos en producción"
                  : "No hay pedidos terminados"}
          </strong>
          <p>{consulta ? "Prueba con otro código, cliente o proyecto." : "Los pedidos aparecerán aquí cuando lleguen a esta etapa."}</p>
        </div>
      ) : (
        <div className={styles.list}>
          {visibles.map((trabajo) => {
            const { pedido, resumen, preparacion, control, controlError } = trabajo;
            const base = `/pedidos/${encodeURIComponent(pedido.id)}`;
            const zipTiff = enlaceHttps(preparacion?.enlaceZipTiff);
            return (
              <article className={styles.card} key={pedido.id}>
                <div className={styles.cardMain}>
                  <div className={styles.cardHeading}>
                    <div>
                      <Link className={styles.code} href={base}>
                        {pedido.codigo}
                      </Link>
                      <h3>{pedido.nombreProyecto || pedido.cliente.nombreFacturacion}</h3>
                      <p>{pedido.nombreProyecto ? pedido.cliente.nombreFacturacion : "Cliente"}</p>
                    </div>
                    <span
                      className={tab === "cola" ? styles.badgeQueue : tab === "produccion" ? styles.badgeProduction : styles.badgeFinished}
                    >
                      {tab === "cola"
                        ? "En cola"
                        : tab === "produccion"
                          ? "En producción"
                          : pedido.estado === "ENTREGADO"
                            ? "Entregado"
                            : "En entrega"}
                    </span>
                  </div>
                  <div className={styles.info}>
                    {tab === "terminados" ? (
                      <>
                        <span>
                          <CalendarDays size={16} /> Finalización:{" "}
                          <strong>
                            {controlError
                              ? "No disponible"
                              : control?.finalizadoEn
                                ? fechaFinalizacion.format(new Date(control.finalizadoEn))
                                : "No registrada"}
                          </strong>
                        </span>
                        <span>
                          <CheckCircle2 size={16} /> Finalizó:{" "}
                          <strong>{controlError ? "No disponible" : (control?.finalizadoPor?.nombre ?? "No registrado")}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          <CalendarDays size={16} /> Entrega: <strong>{formatDate(pedido.fechaCompromiso)}</strong>
                        </span>
                        <span>
                          <Layers3 size={16} />{" "}
                          {preparacion?.formato === "PARTES"
                            ? `${preparacion.resumenPartes.totalPartes} partes`
                            : preparacion
                              ? "Preparación aprobada"
                              : "Preparación no disponible"}
                        </span>
                      </>
                    )}
                    <span>
                      <Shirt size={16} /> {resumen ? `${resumen.totalPrendas} productos registrados` : "Resumen no disponible"}
                    </span>
                  </div>
                  {resumen && (
                    <div className={styles.fabric}>
                      {resumen.camisetas > 0 && <span>Camisetas: {resumen.camisetas}</span>}
                      {resumen.shorts > 0 && <span>Shorts: {resumen.shorts}</span>}
                      {resumen.paresMedias > 0 && <span>Pares de medias: {resumen.paresMedias}</span>}
                      {resumen.faldas > 0 && <span>Faldas: {resumen.faldas}</span>}
                    </div>
                  )}
                  {preparacion?.formato === "PARTES" && (
                    <div className={styles.fabric}>
                      {preparacion.resumenPartes.telas.map((tela) => (
                        <span key={tela.telaValorId}>
                          {tela.telaEtiqueta}: {tela.partes} {tela.partes === 1 ? "parte" : "partes"} · {tela.largoTotalCm} cm
                        </span>
                      ))}
                      {preparacion.resumenPartes.partesRib > 0 && (
                        <span>
                          RIB: {preparacion.resumenPartes.partesRib} {preparacion.resumenPartes.partesRib === 1 ? "parte" : "partes"} ·{" "}
                          {preparacion.resumenPartes.largoRibCm} cm
                        </span>
                      )}
                    </div>
                  )}
                  {trabajo.error && <p className={styles.cardError}>No se pudo cargar todo el detalle: {trabajo.error}</p>}
                </div>
                <div className={styles.actions}>
                  {tab === "terminados" ? (
                    <>
                      <Link className={styles.secondary} href={base}>
                        Ver pedido <ArrowRight size={16} />
                      </Link>
                      <Link className={styles.secondary} href={`${base}/produccion`}>
                        Ver producción <ArrowRight size={16} />
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link className={styles.secondary} href={`${base}/preparacion`}>
                        Ver preparación <ArrowRight size={16} />
                      </Link>
                      {zipTiff && (
                        <a className={styles.secondary} href={zipTiff} target="_blank" rel="noopener noreferrer">
                          Abrir ZIP con TIFF <ArrowRight size={16} />
                        </a>
                      )}
                      <Link className={styles.secondary} href={`${base}/produccion`}>
                        Ver producción <ArrowRight size={16} />
                      </Link>
                      {puedeOperar && (
                        <button
                          type="button"
                          className={tab === "cola" ? styles.primary : styles.finish}
                          disabled={pendiente}
                          onClick={() => (tab === "cola" ? ejecutar(trabajo) : solicitarFinalizacion(trabajo))}
                        >
                          {accionId === pedido.id && pendiente ? (
                            "Procesando…"
                          ) : tab === "cola" ? (
                            <>
                              <Play size={16} /> Iniciar producción
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={16} /> Finalizar producción
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ConfirmacionFinalizar
        estado={confirmacion?.estado ?? null}
        codigo={confirmacion?.trabajo.pedido.codigo}
        pendiente={pendiente}
        onClose={() => setConfirmacion(null)}
        onConfirm={() => {
          if (confirmacion) ejecutar(confirmacion.trabajo);
        }}
      />
    </main>
  );
}
