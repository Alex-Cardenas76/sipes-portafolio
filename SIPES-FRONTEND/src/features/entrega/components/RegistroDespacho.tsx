"use client";

import { ClipboardList } from "lucide-react";
import type { RolUsuario } from "@/lib/auth/roles";
import type { EstadoPedido } from "@/types/pedido";
import type { DatosEntrega } from "../api/entrega.api";
import type { MensajeEntrega, PagoEnvio } from "./tiposEntrega";
import styles from "./entrega.module.css";

import { Select } from "@/components/ui/Select/Select";
interface RegistroDespachoProps {
  rol: RolUsuario | null;
  pedidoEstado: EstadoPedido;
  datos: DatosEntrega | null;
  numeroGuia: string | null;
  recojoRegistrado: boolean;
  puedeOperar: boolean;
  datosCompletos: boolean;
  comercialCerrado: boolean;
  guia: string;
  onGuia: (valor: string) => void;
  costoEnvio: string;
  onCostoEnvio: (valor: string) => void;
  pagoEnvio: PagoEnvio;
  onPagoEnvio: (valor: PagoEnvio) => void;
  entregaAgenciaConfirmada: boolean;
  onEntregaAgenciaConfirmada: (valor: boolean) => void;
  mensajeEnvio: MensajeEntrega | null;
  pendiente: boolean;
  onGuardarEnvio: (actualizacion: boolean) => void;
}

/** Tarjeta de Despacho: resumen del envio y formulario con los datos que da la agencia. */
export function RegistroDespacho({
  rol,
  pedidoEstado,
  datos,
  numeroGuia,
  recojoRegistrado,
  puedeOperar,
  datosCompletos,
  comercialCerrado,
  guia,
  onGuia,
  costoEnvio,
  onCostoEnvio,
  pagoEnvio,
  onPagoEnvio,
  entregaAgenciaConfirmada,
  onEntregaAgenciaConfirmada,
  mensajeEnvio,
  pendiente,
  onGuardarEnvio,
}: RegistroDespachoProps) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <h2>Registro de despacho</h2>
          <p>{recojoRegistrado ? "Datos para entregar el pedido en el local." : "Datos del envío y su seguimiento."}</p>
        </div>
        <ClipboardList size={21} aria-hidden="true" />
      </div>
      <dl className={styles.summary}>
        <div>
          <dt>Modalidad</dt>
          <dd>
            {datos?.modalidad === "RECOJO_EN_LOCAL"
              ? "Recojo en local"
              : datos?.modalidad === "ENVIO_LOCAL"
                ? "Envío local"
                : datos?.modalidad === "ENVIO_PROVINCIA"
                  ? "Envío a provincia"
                  : "Sin registrar"}
          </dd>
        </div>
        {recojoRegistrado && (
          <div>
            <dt>Persona autorizada</dt>
            <dd>{datos?.nombreCompleto || "Sin registrar"}</dd>
          </div>
        )}
        {datos && !recojoRegistrado && !(rol === "DESPACHO" && pedidoEstado === "LISTO_PARA_ENTREGA") && (
          <>
            <div>
              <dt>Agencia</dt>
              <dd>{datos.agencia || "—"}</dd>
            </div>
            <div>
              <dt>Guía</dt>
              <dd>{numeroGuia || "—"}</dd>
            </div>
            <div>
              <dt>Costo de envío</dt>
              <dd>{datos.costoEnvio != null ? `S/ ${datos.costoEnvio.toFixed(2)}` : "—"}</dd>
            </div>
            <div>
              <dt>Quién paga</dt>
              <dd>
                {datos.pagoEnvio === "DESTINATARIO"
                  ? "Destinatario"
                  : datos.pagoEnvio === "SUBLITEX"
                    ? "SubliteX"
                    : datos.pagoEnvio === "PAGADO"
                      ? "Ya pagado (responsable no especificado)"
                      : "—"}
              </dd>
            </div>
          </>
        )}
      </dl>
      {puedeOperar &&
        rol === "DESPACHO" &&
        datos &&
        datosCompletos &&
        datos.modalidad !== "RECOJO_EN_LOCAL" &&
        comercialCerrado &&
        pedidoEstado === "LISTO_PARA_ENTREGA" && (
          <div className={styles.actions}>
            <div className={styles.inlineAction}>
              <strong>Datos proporcionados por la agencia</strong>
              <label>
                Guía (opcional)
                <input value={guia} onChange={(event) => onGuia(event.target.value)} maxLength={80} />
              </label>
              <label>
                Costo de envío *
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={costoEnvio}
                  onChange={(event) => onCostoEnvio(event.target.value)}
                />
              </label>
              <label>
                ¿Quién paga el envío? *
                <Select required value={pagoEnvio} onChange={(valor) => onPagoEnvio(valor as PagoEnvio)}>
                  <option value="">Selecciona una opción</option>
                  <option value="DESTINATARIO">Destinatario</option>
                  <option value="SUBLITEX">SubliteX</option>
                  {datos.pagoEnvio === "PAGADO" && <option value="PAGADO">Ya pagado (selecciona quién pagó)</option>}
                </Select>
              </label>
              <label className={styles.confirmacionAgencia}>
                <input
                  type="checkbox"
                  checked={Boolean(datos.entregadoAgenciaEn) || entregaAgenciaConfirmada}
                  disabled={Boolean(datos.entregadoAgenciaEn)}
                  onChange={(event) => onEntregaAgenciaConfirmada(event.target.checked)}
                />
                {datos.entregadoAgenciaEn
                  ? "Paquete entregado a la agencia (ya registrado)"
                  : "Confirmo que entregué el paquete a la agencia"}
              </label>
              {mensajeEnvio && (
                <p
                  className={mensajeEnvio.error ? styles.mensajeEnvioError : styles.mensajeEnvioExito}
                  role={mensajeEnvio.error ? "alert" : "status"}
                >
                  {mensajeEnvio.texto}
                </p>
              )}
              {!datos.entregadoAgenciaEn && !comercialCerrado && (
                <p className={styles.avisoDespacho}>
                  Recepción debe revisar la confirmación y registrar el pago pendiente antes de confirmar el despacho.
                </p>
              )}
              <button
                type="button"
                className={styles.primary}
                disabled={pendiente || (!datos.entregadoAgenciaEn && !comercialCerrado)}
                onClick={() => onGuardarEnvio(Boolean(datos.entregadoAgenciaEn))}
              >
                {pendiente ? "Guardando..." : "Guardar datos de envío"}
              </button>
            </div>
          </div>
        )}
    </section>
  );
}
