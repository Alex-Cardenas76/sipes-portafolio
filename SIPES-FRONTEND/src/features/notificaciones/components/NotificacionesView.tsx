"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, Bell, BellOff, Check, CheckCheck, Clock3, FileCheck2, FileWarning, Link2Off, RefreshCw, XCircle } from "lucide-react";
import { RUTA_SESION_EXPIRADA, type ResultadoAccion } from "@/lib/api/resultado";
import { formatDateTime } from "@/lib/format/date";
import shared from "@/components/ui/table/tableShared.module.css";
import { actionMarcarLeida, actionMarcarTodasLeidas } from "../actions/notificaciones.actions";
import type { Notificacion } from "../api/notificaciones.api";
import styles from "./notificaciones.module.css";

const TIPOS: Record<Notificacion["tipo"], { etiqueta: string; icono: typeof Bell; color: string }> = {
  PREPARACION_LISTA_DISENO: { etiqueta: "Preparación lista para Diseño", icono: FileCheck2, color: "azul" },
  PREPARACION_PARA_REVISION: { etiqueta: "Preparación para revisar", icono: FileCheck2, color: "azul" },
  PREPARACION_OBSERVADA: { etiqueta: "Preparación observada", icono: FileWarning, color: "ambar" },
  PREPARACION_APROBADA: { etiqueta: "Preparación aprobada", icono: FileCheck2, color: "azul" },
  PRODUCCION_FINALIZADA: { etiqueta: "Producción finalizada", icono: CheckCheck, color: "azul" },
  RECOJO_ENTREGADO: { etiqueta: "Pedido entregado en local", icono: CheckCheck, color: "azul" },
  BLOQUE_REABIERTO: { etiqueta: "Bloque reabierto", icono: RefreshCw, color: "violeta" },
  ENLACE_EXPIRADO: { etiqueta: "Enlace del cliente expirado", icono: Link2Off, color: "ambar" },
  PEDIDO_CANCELADO: { etiqueta: "Pedido cancelado", icono: XCircle, color: "rojo" },
};

const diaLima = (valor: string | number | Date) => new Date(valor).toLocaleDateString("en-CA", { timeZone: "America/Lima" });

function agruparPorDia(notificaciones: Notificacion[], ahora: number) {
  const hoy = diaLima(ahora);
  const ayer = diaLima(ahora - 24 * 60 * 60 * 1000);
  const grupos: Array<{ titulo: string; items: Notificacion[] }> = [];
  for (const notificacion of notificaciones) {
    const dia = diaLima(notificacion.creadaEn);
    const titulo = dia === hoy ? "Hoy" : dia === ayer ? "Ayer" : "Anteriores";
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === titulo) ultimo.items.push(notificacion);
    else grupos.push({ titulo, items: [notificacion] });
  }
  return grupos;
}

interface NotificacionesViewProps {
  pedidoId?: string;
  notificaciones: Notificacion[];
  soloNoLeidas: boolean;
  error?: string | null;
}

export function NotificacionesView({ pedidoId, notificaciones, soloNoLeidas, error }: NotificacionesViewProps) {
  const router = useRouter();
  const ruta = pedidoId ? `/pedidos/${encodeURIComponent(pedidoId)}/notificaciones` : "/notificaciones";
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const [ahora] = useState(() => Date.now());
  const noLeidas = notificaciones.filter((notificacion) => !notificacion.leidaEn).length;
  const hayNoLeidas = noLeidas > 0;
  const grupos = agruparPorDia(notificaciones, ahora);

  function ejecutar(accion: () => Promise<ResultadoAccion>) {
    setErrorAccion(null);
    iniciarTransicion(async () => {
      const resultado = await accion();
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) setErrorAccion(resultado.error ?? "No se pudo completar la acción.");
      else window.dispatchEvent(new Event("sipes:notificaciones-actualizadas"));
    });
  }

  return (
    <section className={styles.contenedor} aria-labelledby="titulo-notificaciones-personales">
      <div className={styles.seccionCabecera}>
        <div className={styles.seccionTitulo}>
          <h2 id="titulo-notificaciones-personales">{pedidoId ? "Avisos del pedido" : "Mis notificaciones"}</h2>
        </div>
      </div>
      <div className={styles.barra}>
        <div className={styles.filtros} aria-label="Filtrar notificaciones">
          <Link
            href={ruta}
            aria-current={!soloNoLeidas ? "page" : undefined}
            className={`${styles.filtro} ${soloNoLeidas ? "" : styles.filtroActivo}`}
          >
            Todas{!soloNoLeidas && <span className={styles.contadorFiltro}>{notificaciones.length}</span>}
          </Link>
          <Link
            href={`${ruta}?noLeidas=true`}
            aria-current={soloNoLeidas ? "page" : undefined}
            className={`${styles.filtro} ${soloNoLeidas ? styles.filtroActivo : ""}`}
          >
            No leídas{noLeidas > 0 && <span className={`${styles.contadorFiltro} ${styles.contadorNuevo}`}>{noLeidas}</span>}
          </Link>
        </div>
        <button
          type="button"
          className={styles.botonMarcarTodas}
          disabled={pendiente || !hayNoLeidas}
          onClick={() => ejecutar(() => actionMarcarTodasLeidas(pedidoId))}
        >
          <CheckCheck size={16} aria-hidden="true" />
          Marcar todas como leídas
        </button>
      </div>

      {(error || errorAccion) && (
        <div className={shared.inlineWarning} role="alert">
          {error ?? errorAccion}
        </div>
      )}
      {!error && (notificaciones.length === 0 ? (
        <div className={styles.vacio}>
          <span className={styles.vacioIcono}>
            <BellOff size={23} aria-hidden="true" />
          </span>
          <strong>{soloNoLeidas ? "Todo al día" : "Aún no tienes notificaciones"}</strong>
          <p>{pedidoId
            ? soloNoLeidas ? "No tienes avisos sin leer de este pedido." : "Aquí aparecerán los avisos de este pedido dirigidos a tu cuenta."
            : soloNoLeidas ? "No tienes notificaciones sin leer." : "Aquí aparecerán las novedades de tus pedidos."}</p>
        </div>
      ) : (
        <div className={styles.grupos}>
          {grupos.map((grupo) => (
            <section key={grupo.titulo} className={styles.grupoDia}>
              <h3 className={styles.tituloDia}>
                {grupo.titulo}
                <span className={styles.contadorFiltro}>{grupo.items.length}</span>
              </h3>
              <ul className={styles.lista}>
                {grupo.items.map((notificacion) => {
                  const tipo = TIPOS[notificacion.tipo];
                  const Icono = tipo.icono;
                  const preparacion = notificacion.tipo.startsWith("PREPARACION_");
                  const mostrarDetalle = !["PREPARACION_LISTA_DISENO", "PREPARACION_PARA_REVISION"].includes(notificacion.tipo);
                  return (
                    <li key={notificacion.id} className={`${styles.item} ${notificacion.leidaEn ? styles.itemLeido : styles.itemNoLeido}`}>
                      <span className={`${styles.iconoAviso} ${styles[tipo.color]}`}>
                        <Icono size={20} aria-hidden="true" />
                      </span>
                      <div className={styles.contenido}>
                        <div className={styles.lineaTipo}>
                          <strong className={styles.tipo}>
                            {notificacion.tipo === "BLOQUE_REABIERTO" && notificacion.entidad === "VersionBloque"
                              ? "Cambios listos para revisar"
                              : tipo.etiqueta}
                          </strong>
                          <span className={notificacion.leidaEn ? styles.estadoLeido : styles.estadoNuevo}>
                            {notificacion.leidaEn ? "Leída" : "No leída"}
                          </span>
                        </div>
                        {mostrarDetalle && <p className={styles.mensaje}>{notificacion.mensaje}</p>}
                        <span className={styles.meta} suppressHydrationWarning>
                          {!pedidoId && <span className={styles.codigoPedido}>{notificacion.pedido.codigo}</span>}
                          <span className={styles.fecha}>
                            <Clock3 size={13} aria-hidden="true" />
                            {formatDateTime(notificacion.creadaEn)}
                          </span>
                        </span>
                      </div>
                      <div className={styles.acciones}>
                        {!notificacion.leidaEn && (
                          <button
                            type="button"
                            className={styles.botonLectura}
                            disabled={pendiente}
                            onClick={() => ejecutar(() => actionMarcarLeida(notificacion.id, pedidoId))}
                          >
                            <Check size={15} aria-hidden="true" />
                            Marcar leída
                          </button>
                        )}
                        <Link
                          href={`/pedidos/${encodeURIComponent(notificacion.pedidoId)}${preparacion ? "/preparacion" : notificacion.tipo === "PRODUCCION_FINALIZADA" || notificacion.tipo === "RECOJO_ENTREGADO" ? "/entrega" : notificacion.tipo === "BLOQUE_REABIERTO" ? "/historial" : ""}`}
                          className={styles.botonSecundario}
                        >
                          {preparacion
                            ? "Ver preparación"
                            : notificacion.tipo === "PRODUCCION_FINALIZADA" || notificacion.tipo === "RECOJO_ENTREGADO"
                              ? "Ver entrega"
                              : notificacion.tipo === "BLOQUE_REABIERTO"
                                ? "Ver historial"
                                : "Ver pedido"}
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ))}
    </section>
  );
}
