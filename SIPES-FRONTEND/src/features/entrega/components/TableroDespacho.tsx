"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, Search, Truck } from "lucide-react";
import type { PedidoResumen } from "@/features/pedidos/types/pedido";
import type { DatosEntrega } from "../api/entrega.api";
import type { RolUsuario } from "@/lib/auth/roles";
import styles from "@/features/produccion/components/tableroProduccion.module.css";
import entregaStyles from "./entrega.module.css";

type Trabajo = { pedido: PedidoResumen; entrega: DatosEntrega | null; error: string | null; comercialCerrado: boolean | null };
type Tab = "pendientes" | "enviados" | "entregados";

export function TableroDespacho({
  trabajos,
  errorPendientes,
  errorEntregados,
  sinVerificar,
  rol,
  usuarioId,
}: {
  trabajos: Trabajo[];
  errorPendientes: string | null;
  errorEntregados: string | null;
  sinVerificar: boolean;
  rol: RolUsuario;
  usuarioId: string;
}) {
  const [tab, setTab] = useState<Tab>(rol === "RECEPCIONISTA" ? "enviados" : "pendientes");
  const [busqueda, setBusqueda] = useState("");
  const pendientes = trabajos.filter(({ pedido, entrega }) => pedido.estado === "LISTO_PARA_ENTREGA" && !entrega?.entregadoAgenciaEn);
  const enviados = trabajos.filter(({ pedido, entrega }) => pedido.estado === "LISTO_PARA_ENTREGA" && Boolean(entrega?.entregadoAgenciaEn));
  const entregados = trabajos.filter(({ pedido }) => pedido.estado === "ENTREGADO");
  const consulta = busqueda.trim().toLocaleLowerCase("es");
  const visibles = (tab === "pendientes" ? pendientes : tab === "enviados" ? enviados : entregados).filter(({ pedido }) =>
    `${pedido.codigo} ${pedido.cliente.nombreFacturacion} ${pedido.nombreProyecto ?? ""}`.toLocaleLowerCase("es").includes(consulta),
  );
  const error = tab === "entregados" ? errorEntregados : errorPendientes;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Truck size={25} />
        </span>
        <div>
          <h1>Entregas</h1>
          <p>
            {rol === "RECEPCIONISTA"
              ? "Consulta los envíos pendientes de confirmar y el seguimiento del equipo."
              : "Consulta los pedidos pendientes, enviados y entregados."}
          </p>
        </div>
      </header>
      <div className={styles.tabs} role="tablist" aria-label="Seguimiento de entrega">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pendientes"}
          className={tab === "pendientes" ? styles.activeTab : ""}
          onClick={() => setTab("pendientes")}
        >
          <ClipboardList size={19} /> Pendientes <span>{errorPendientes ? "—" : pendientes.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "enviados"}
          className={tab === "enviados" ? styles.activeTab : ""}
          onClick={() => setTab("enviados")}
        >
          <Truck size={19} /> Enviados <span>{errorPendientes ? "—" : enviados.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "entregados"}
          className={tab === "entregados" ? styles.activeTab : ""}
          onClick={() => setTab("entregados")}
        >
          <CheckCircle2 size={19} /> Entregados <span>{errorEntregados ? "—" : entregados.length}</span>
        </button>
      </div>
      <div className={styles.toolbar}>
        <div>
          <h2>{tab === "pendientes" ? "Pendientes de entrega" : tab === "enviados" ? "Enviados a la agencia" : "Pedidos entregados"}</h2>
          <p>
            {tab === "pendientes"
              ? "Pedidos listos para atender en despacho o recojo en local."
              : tab === "enviados"
                ? "Pedidos en camino o pendientes de confirmación del cliente."
                : "Pedidos cuya entrega ya fue confirmada."}
          </p>
        </div>
        <label className={styles.search}>
          <Search size={18} />
          <span className="srOnly">Buscar pedido</span>
          <input value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar código o cliente" />
        </label>
      </div>
      {rol === "RECEPCIONISTA" && tab === "enviados" && (
        <p className={entregaStyles.ayudaResponsable}>
          Se muestran los envíos de todo el equipo. El contador del menú indica los pedidos bajo tu responsabilidad.
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {tab !== "entregados" && sinVerificar && (
        <p className={styles.error} role="alert">
          No se pudo verificar toda la información de algunos pedidos. Actualiza la página para volver a intentarlo.
        </p>
      )}
      {visibles.length === 0 && !error ? (
        <div className={styles.empty}>
          <span>
            <ClipboardList size={25} />
          </span>
          <strong>{consulta ? "No hay resultados para la búsqueda" : "No hay pedidos en esta sección"}</strong>
        </div>
      ) : (
        <div className={styles.list}>
          {visibles.map(({ pedido, entrega, error: errorEntrega, comercialCerrado }) => {
            const detalle = errorEntrega
              ? "Datos de entrega no disponibles"
              : !entrega
                ? "Datos de entrega pendientes"
                : entrega.modalidad === "RECOJO_EN_LOCAL"
                  ? "Recojo en local"
                  : entrega.modalidad === "ENVIO_LOCAL"
                    ? "Envío local"
                    : "Envío a provincia";
            return (
              <article className={styles.card} key={pedido.id}>
                <div className={styles.cardMain}>
                  <div className={styles.cardHeading}>
                    <div>
                      <Link className={styles.code} href={`/pedidos/${encodeURIComponent(pedido.id)}/entrega`}>
                        {pedido.codigo}
                      </Link>
                      <h3>{pedido.nombreProyecto || pedido.cliente.nombreFacturacion}</h3>
                      <p>{pedido.nombreProyecto ? pedido.cliente.nombreFacturacion : "Cliente"}</p>
                    </div>
                    <span className={tab === "entregados" ? styles.badgeFinished : styles.badgeQueue}>
                      {tab === "entregados"
                        ? "Entregado"
                        : errorEntrega
                          ? "Sin verificar"
                          : entrega?.entregadoAgenciaEn
                            ? "Enviado"
                            : "Pendiente"}
                    </span>
                  </div>
                  {rol === "RECEPCIONISTA" && tab === "enviados" && (
                    <p className={entregaStyles.responsableEntrega}>
                      {pedido.responsableInterno.id === usuarioId
                        ? "Pedido bajo tu responsabilidad"
                        : `Responsable: ${pedido.responsableInterno.nombre}`}
                    </p>
                  )}
                  <div className={styles.info}>
                    <span>
                      <Truck size={16} /> {detalle}
                    </span>
                    {entrega?.agencia && (
                      <span>
                        Medio de envío: <strong>{entrega.agencia}</strong>
                      </span>
                    )}
                    {entrega?.numeroGuia && (
                      <span>
                        Guía: <strong>{entrega.numeroGuia}</strong>
                      </span>
                    )}
                  </div>
                  {pedido.estado === "LISTO_PARA_ENTREGA" && entrega?.modalidad === "RECOJO_EN_LOCAL" && comercialCerrado !== true && (
                    <p className={entregaStyles.avisoListaComercial}>
                      {comercialCerrado === false
                        ? "Revisa el pago antes de entregar el pedido. Si hay saldo pendiente, puedes registrarlo al atender el recojo."
                        : "No se pudo verificar el estado del pago. Abre el pedido para consultarlo."}
                    </p>
                  )}
                  {errorEntrega && (
                    <p className={styles.cardError}>No se pudo verificar el seguimiento. Abre el pedido para intentarlo de nuevo.</p>
                  )}
                </div>
                <div className={styles.actions}>
                  <Link className={styles.secondary} href={`/pedidos/${encodeURIComponent(pedido.id)}/entrega`}>
                    Ver entrega <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
