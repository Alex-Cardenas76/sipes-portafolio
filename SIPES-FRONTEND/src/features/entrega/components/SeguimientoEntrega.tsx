"use client";

import { Check, Circle, MapPin, PackageCheck } from "lucide-react";
import type { EstadoPedido } from "@/types/pedido";
import type { DatosEntrega } from "../api/entrega.api";
import type { MensajeEntrega } from "./tiposEntrega";
import styles from "./entrega.module.css";

interface SeguimientoEntregaProps {
  pedidoEstado: EstadoPedido;
  datos: DatosEntrega | null;
  enEntrega: boolean;
  pedidoEntregado: boolean;
  recojoRegistrado: boolean;
  entregaEnAgencia: boolean;
  puedeOperar: boolean;
  puedeConfirmar: boolean;
  motivoEntregaBloqueada: string | null;
  mensajeSeguimiento: MensajeEntrega | null;
  mostrarMensaje: boolean;
  pendiente: boolean;
  onConfirmarEntrega: () => void;
}

/** Tarjeta con los hitos de la entrega y el boton para confirmar que el cliente recibio el pedido. */
export function SeguimientoEntrega({
  pedidoEstado,
  datos,
  enEntrega,
  pedidoEntregado,
  recojoRegistrado,
  entregaEnAgencia,
  puedeOperar,
  puedeConfirmar,
  motivoEntregaBloqueada,
  mensajeSeguimiento,
  mostrarMensaje,
  pendiente,
  onConfirmarEntrega,
}: SeguimientoEntregaProps) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <h2>Seguimiento del pedido</h2>
          <p>Avance registrado en SIPES.</p>
        </div>
        <MapPin size={21} aria-hidden="true" />
      </div>
      {pedidoEstado === "CANCELADO" ? (
        <p className={styles.trackingNote}>El pedido está cancelado.</p>
      ) : (
        <ol className={styles.tracking}>
          <li className={enEntrega ? styles.trackingDone : styles.trackingPending}>
            <span>{enEntrega ? <Check size={15} /> : <Circle size={14} />}</span>
            <div>
              <strong>Pedido en entrega</strong>
              <p>{enEntrega ? "Producción finalizada." : "Pendiente de finalizar producción."}</p>
            </div>
          </li>
          <li className={datos ? styles.trackingDone : styles.trackingPending}>
            <span>{datos ? <Check size={15} /> : <Circle size={14} />}</span>
            <div>
              <strong>Datos de entrega</strong>
              <p>{datos ? "Datos registrados por Recepción." : "Pendientes de registrar por Recepción."}</p>
            </div>
          </li>
          {datos && !recojoRegistrado && (
            <li className={entregaEnAgencia ? styles.trackingDone : styles.trackingPending}>
              <span>{entregaEnAgencia ? <Check size={15} /> : <Circle size={14} />}</span>
              <div>
                <strong>Entregado a la agencia</strong>
                <p>{entregaEnAgencia ? "Enviado · pendiente de confirmación del cliente." : "Pendiente de registrar el despacho."}</p>
              </div>
            </li>
          )}
          <li className={pedidoEntregado ? styles.trackingDone : styles.trackingPending}>
            <span>{pedidoEntregado ? <Check size={15} /> : <PackageCheck size={15} />}</span>
            <div>
              <strong>Entregado al cliente</strong>
              <p>
                {pedidoEntregado
                  ? "Entrega confirmada."
                  : !datos
                    ? "Primero registra los datos de entrega."
                    : recojoRegistrado
                      ? "Pendiente de recojo en local."
                      : "Pendiente de confirmación del cliente."}
              </p>
            </div>
          </li>
        </ol>
      )}
      {puedeOperar && puedeConfirmar && !pedidoEntregado && (
        <div className={styles.actions}>
          {motivoEntregaBloqueada && !pedidoEntregado && <p className={styles.trackingNote}>{motivoEntregaBloqueada}</p>}
          {mensajeSeguimiento && mostrarMensaje && (
            <p
              className={mensajeSeguimiento.error ? styles.mensajeEnvioError : styles.mensajeEnvioExito}
              role={mensajeSeguimiento.error ? "alert" : "status"}
            >
              {mensajeSeguimiento.texto}
            </p>
          )}
          <button
            type="button"
            className={styles.primary}
            disabled={pendiente || Boolean(motivoEntregaBloqueada)}
            onClick={onConfirmarEntrega}
          >
            {datos?.modalidad === "RECOJO_EN_LOCAL" ? "Confirmar entrega al cliente" : "Cliente recibió el pedido"}
          </button>
        </div>
      )}
    </section>
  );
}
