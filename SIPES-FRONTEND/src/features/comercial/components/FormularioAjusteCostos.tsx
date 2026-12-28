"use client";

import { useState, type FormEvent } from "react";
import { Select } from "@/components/ui/Select/Select";
import { actionAgregarAjusteCostos } from "../actions/costos.actions";
import type { AgregarAjusteCostos, Costos } from "../api/costos.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import { dineroANumero } from "../utils/dinero";
import styles from "./comercial.module.css";

interface FormularioAjusteCostosProps {
  pedidoId: string;
  costos: Costos;
}

const TIPOS_AJUSTE: Array<{ value: AgregarAjusteCostos["tipo"]; label: string }> = [
  { value: "ADICIONAL", label: "Adicional" },
  { value: "DESCUENTO", label: "Descuento autorizado" },
  { value: "ENVIO", label: "Envío" },
  { value: "OTRO", label: "Otro" },
];

export function FormularioAjusteCostos({ pedidoId, costos }: FormularioAjusteCostosProps) {
  const { error, pendiente, ejecutar, mostrarError } = useAccionComercial();
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<AgregarAjusteCostos["tipo"]>("ADICIONAL");
  const [descripcion, setDescripcion] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [precio, setPrecio] = useState("");
  const [motivo, setMotivo] = useState("");

  function cerrar() {
    setAbierto(false);
    setDescripcion("");
    setCantidad("1");
    setPrecio("");
    setMotivo("");
    mostrarError(null);
  }

  function agregar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const unidades = Number(cantidad);
    const importe = dineroANumero(precio);
    if (!descripcion.trim()) return mostrarError("Describe el concepto.");
    if (!Number.isInteger(unidades) || unidades < 1) return mostrarError("La cantidad debe ser un entero desde 1.");
    if (importe === null || importe < 0) return mostrarError("Indica un importe válido, con hasta dos decimales.");
    if (!motivo.trim()) return mostrarError("Indica el motivo del ajuste.");
    ejecutar(
      () =>
        actionAgregarAjusteCostos(pedidoId, costos.id, {
          tipo,
          descripcion: descripcion.trim(),
          cantidad: unidades,
          precioUnitario: importe,
          motivo: motivo.trim(),
        }),
      cerrar,
    );
  }

  if (!abierto) {
    return (
      <div className={styles.actions}>
        <button type="button" className={styles.buttonSecondary} onClick={() => setAbierto(true)}>
          Agregar ajuste
        </button>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={agregar}>
      <h3 className={styles.sectionTitle}>Nuevo ajuste</h3>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label htmlFor="ajuste-tipo">Tipo</label>
          <Select id="ajuste-tipo" value={tipo} onChange={(valor) => setTipo(valor as AgregarAjusteCostos["tipo"])} options={TIPOS_AJUSTE} />
        </div>
        <div className={styles.field}>
          <label htmlFor="ajuste-descripcion">Descripción</label>
          <input id="ajuste-descripcion" className={styles.input} maxLength={200} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="ajuste-cantidad">Cantidad</label>
          <input id="ajuste-cantidad" className={styles.input} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="ajuste-precio">{tipo === "DESCUENTO" ? "Importe a descontar (S/)" : "Precio unitario (S/)"}</label>
          <input id="ajuste-precio" className={styles.input} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} />
        </div>
      </div>
      <div className={styles.field}>
        <label htmlFor="ajuste-motivo">Motivo</label>
        <input id="ajuste-motivo" className={styles.input} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <div className={styles.actions}>
        <button type="submit" className={styles.button} disabled={pendiente}>
          {pendiente ? "Guardando..." : "Agregar"}
        </button>
        <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={cerrar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
