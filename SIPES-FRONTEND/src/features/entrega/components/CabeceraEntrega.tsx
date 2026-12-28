"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, RefreshCw, Truck } from "lucide-react";
import type { RolUsuario } from "@/lib/auth/roles";
import type { EstadoPedido } from "@/types/pedido";
import styles from "./entrega.module.css";

interface CabeceraEntregaProps {
  pedidoId: string;
  rol: RolUsuario | null;
  pedidoEstado: EstadoPedido;
  comercialCerrado: boolean;
  saldoPendiente: string | null | undefined;
  errorResumenComercial: string | null;
  puedeVerComercial: boolean;
  puedeCobrarRecojo: boolean;
  recojoRegistrado: boolean;
  pagoRegistrado: boolean;
  onRegistrarPago: () => void;
}

/** Titulo de la pantalla y aviso del estado comercial (saldo y cierre) que condiciona la entrega. */
export function CabeceraEntrega({
  pedidoId,
  rol,
  pedidoEstado,
  comercialCerrado,
  saldoPendiente,
  errorResumenComercial,
  puedeVerComercial,
  puedeCobrarRecojo,
  recojoRegistrado,
  pagoRegistrado,
  onRegistrarPago,
}: CabeceraEntregaProps) {
  const router = useRouter();

  return (
    <div className={styles.cabeceraEntrega}>
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Truck size={25} aria-hidden="true" />
        </span>
        <div>
          <h1>Entrega</h1>
          <p>
            {rol === "DESPACHO"
              ? "Consulta los datos y gestiona la entrega del pedido."
              : "Registra los datos y consulta el avance de la entrega."}
          </p>
        </div>
      </header>

      {pedidoEstado !== "CANCELADO" && (
        <section
          className={`${styles.avisoComercial} ${comercialCerrado ? styles.avisoComercialListo : styles.avisoComercialPendiente}`}
          aria-label="Estado comercial del pedido"
        >
          <span className={styles.avisoComercialIcono}>
            {comercialCerrado ? <CheckCircle2 size={23} aria-hidden="true" /> : <AlertTriangle size={23} aria-hidden="true" />}
          </span>
          <div className={styles.avisoComercialContenido}>
            <strong>
              {comercialCerrado
                ? rol === "DESPACHO"
                  ? "Pedido habilitado para entrega"
                  : "Pago completo · Comercial cerrado"
                : saldoPendiente
                  ? `Saldo pendiente: S/ ${saldoPendiente}`
                  : rol === "DESPACHO"
                    ? "Entrega pendiente de verificación"
                    : "Pago o cierre comercial pendiente"}
            </strong>
            <p>
              {comercialCerrado
                ? "El pedido cumple el requisito comercial para su entrega."
                : puedeVerComercial
                  ? errorResumenComercial
                    ? "No se pudo consultar el saldo. Revisa Cotización y pagos."
                    : saldoPendiente
                      ? "Registra el saldo en Cotización y pagos para habilitar la entrega."
                      : "Revisa la confirmación y el saldo en Cotización y pagos. Puedes registrar los datos de entrega."
                  : puedeCobrarRecojo
                    ? "Cobra y registra el pago antes de confirmar el recojo."
                    : recojoRegistrado
                      ? "No se pudo habilitar el cobro. Consulta con Recepción y comprueba el estado."
                      : "Recepción debe revisar la confirmación y el pago antes de entregar el pedido."}
            </p>
            {pagoRegistrado && <p role="status">Pago registrado correctamente.</p>}
          </div>
          {!comercialCerrado &&
            (puedeVerComercial ? (
              <Link className={styles.avisoComercialAccion} href={`/pedidos/${encodeURIComponent(pedidoId)}/comercial`}>
                Ver pagos
              </Link>
            ) : puedeCobrarRecojo ? (
              <button type="button" className={styles.avisoComercialAccion} onClick={onRegistrarPago}>
                Registrar pago
              </button>
            ) : (
              <button type="button" className={styles.avisoComercialAccion} onClick={() => router.refresh()}>
                <RefreshCw size={15} aria-hidden="true" /> Comprobar pago
              </button>
            ))}
        </section>
      )}
    </div>
  );
}
