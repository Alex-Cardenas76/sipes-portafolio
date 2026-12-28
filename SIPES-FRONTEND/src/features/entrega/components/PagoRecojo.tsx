"use client";

import { useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { actionRegistrarPago } from "@/features/comercial/actions/comercial.actions";
import type { RegistrarPago } from "@/features/comercial/api/comercial.api";
import { dineroACentavos, montoNoSuperaSaldo, montoValido } from "@/features/comercial/utils/dinero";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import styles from "./entrega.module.css";

import { Select } from "@/components/ui/Select/Select";
const medios: RegistrarPago["medio"][] = ["EFECTIVO", "TRANSFERENCIA", "YAPE", "PLIN", "TARJETA", "OTRO"];
const tiposComprobante = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export function PagoRecojo({
  pedidoId,
  saldo,
  onClose,
  onRegistrado,
}: {
  pedidoId: string;
  saldo: string;
  onClose: () => void;
  onRegistrado: () => void;
}) {
  const router = useRouter();
  const procesando = useRef(false);
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [monto, setMonto] = useState(saldo);
  const [medio, setMedio] = useState<RegistrarPago["medio"]>("EFECTIVO");
  const [operacion, setOperacion] = useState("");
  const [notas, setNotas] = useState("");
  const [comprobante, setComprobante] = useState<File | null>(null);

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (procesando.current) return;
    if (!montoValido(monto)) return setError("Ingresa un monto mayor a cero con hasta dos decimales.");
    if (!montoNoSuperaSaldo(monto, saldo)) return setError(`El monto supera el saldo pendiente de S/ ${saldo}.`);
    if (comprobante && (!tiposComprobante.includes(comprobante.type) || comprobante.size > 10 * 1024 * 1024))
      return setError("El comprobante debe ser PDF, PNG, JPG o WEBP y no superar 10 MB.");
    const centavos = dineroACentavos(monto);
    if (centavos === null) return setError("Ingresa un monto válido.");
    const datos = new FormData();
    datos.set("monto", String(centavos / 100));
    datos.set("medio", medio);
    if (operacion.trim()) datos.set("numeroOperacion", operacion.trim());
    if (notas.trim()) datos.set("notas", notas.trim());
    if (comprobante) datos.set("comprobante", comprobante);

    procesando.current = true;
    setPendiente(true);
    setError(null);
    try {
      const resultado = await actionRegistrarPago(pedidoId, datos);
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo registrar el pago.");
        return;
      }
      onRegistrado();
      router.refresh();
    } catch {
      setError("No se pudo registrar el pago. Inténtalo nuevamente.");
    } finally {
      procesando.current = false;
      setPendiente(false);
    }
  }

  return createPortal(
    <div className={styles.pagoModalFondo}>
      <section
        className={styles.pagoModal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-pago-recojo"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="titulo-pago-recojo">Registrar pago de recojo</h2>
        <p>
          Saldo pendiente: <strong>S/ {saldo}</strong>
        </p>
        {error && (
          <p className={styles.mensajeEnvioError} role="alert">
            {error}
          </p>
        )}
        <form onSubmit={guardar} className={styles.pagoModalForm}>
          <label>
            Monto (S/) *<input value={monto} inputMode="decimal" onChange={(evento) => setMonto(evento.target.value)} required />
          </label>
          <label>
            Medio de pago *
            <Select value={medio} onChange={(valor) => setMedio(valor as RegistrarPago["medio"])}>
              {medios.map((opcion) => (
                <option key={opcion} value={opcion}>
                  {opcion}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Número de operación (opcional)
            <input value={operacion} onChange={(evento) => setOperacion(evento.target.value)} />
          </label>
          <label>
            Notas (opcional)
            <textarea value={notas} onChange={(evento) => setNotas(evento.target.value)} rows={2} />
          </label>
          <label>
            Comprobante (opcional, máximo 10 MB)
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(evento) => setComprobante(evento.target.files?.[0] ?? null)}
            />
          </label>
          <div className={styles.pagoModalAcciones}>
            <button type="button" className={styles.secondary} disabled={pendiente} onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className={styles.primary} disabled={pendiente}>
              {pendiente ? "Registrando..." : "Guardar pago"}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
