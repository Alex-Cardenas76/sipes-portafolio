"use client";

import { CampoFecha } from "@/components/ui/CampoFecha";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useIsClient } from "@/lib/useIsClient";
import type { TarifaCatalogo, TipoProductoCatalogo, TallaCatalogo, AtributoCatalogo } from "@/lib/catalogos/types";
import { ETIQUETA_BASE_TARIFA, TIPOS_TARIFA, type BaseTarifa } from "@/lib/catalogos/types";
import { actionActualizarTarifa, actionCrearTarifa, type TarifaForm } from "../actions/tarifas.actions";
import styles from "./catalogos.module.css";
import { X } from "lucide-react";

import { Select } from "@/components/ui/Select/Select";
interface ModalTarifaFormProps {
  isOpen: boolean;
  onClose: () => void;
  initial?: TarifaCatalogo | null;
  productos: TipoProductoCatalogo[];
  tallas: TallaCatalogo[];
  atributos: AtributoCatalogo[];
}

function fechaLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ModalTarifaForm({ isOpen, onClose, initial, productos, tallas, atributos }: ModalTarifaFormProps) {
  const isClient = useIsClient();
  const hoyStr = fechaLocalInput(new Date().toISOString());

  const [tipo, setTipo] = useState<string>(initial?.tipo ?? "PRODUCTO");
  const [concepto, setConcepto] = useState(initial?.concepto ?? "");
  const [valor, setValor] = useState(initial ? String(initial.valor) : "");
  const [base, setBase] = useState<BaseTarifa>(initial?.base ?? "PRENDA");
  const [vigenteDesde, setVigenteDesde] = useState(initial?.vigenteDesde ? fechaLocalInput(initial.vigenteDesde) : hoyStr);
  const [vigenteHasta, setVigenteHasta] = useState(fechaLocalInput(initial?.vigenteHasta));
  const [nota, setNota] = useState(initial?.nota ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const usaBase = ["TALLA", "TELA", "CUELLO"].includes(tipo);
  const opciones =
    tipo === "PRODUCTO"
      ? productos.filter((p) => p.activo).map((p) => ({ codigo: p.codigo, etiqueta: p.nombre }))
      : tipo === "TALLA"
        ? tallas.filter((t) => t.activo).map((t) => ({ codigo: t.codigo, etiqueta: t.etiqueta }))
        : tipo === "ADICIONAL"
          ? [
              ...productos.filter((p) => p.activo).map((p) => ({ codigo: `ARQUERO_${p.codigo}`, etiqueta: `Arquero · ${p.nombre}` })),
              { codigo: "OBSEQUIO", etiqueta: "Obsequio" },
              { codigo: "MUESTRA", etiqueta: "Muestra" },
            ]
          : atributos
              .filter((a) => a.activo && a.codigo === tipo)
              .flatMap((a) => a.valores.filter((v) => v.activo).map((v) => ({ codigo: v.codigo, etiqueta: v.etiqueta })));
  const opcionesUnicas = [...new Map(opciones.map((opcion) => [opcion.codigo, opcion])).values()];

  if (!isOpen || !isClient) return null;

  function handleReset() {
    setError(null);
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const data: TarifaForm = {
      tipo: tipo as TarifaForm["tipo"],
      concepto,
      valor,
      base: initial ? base : usaBase ? base : "PRENDA",
      vigenteDesde,
      ...(vigenteHasta ? { vigenteHasta } : {}),
      ...(nota.trim() ? { nota } : {}),
    };

    setError(null);
    startTransition(async () => {
      const res = initial ? await actionActualizarTarifa(initial.id, data) : await actionCrearTarifa(data);

      if (!res.ok) {
        setError(res.error || "No se pudo guardar la tarifa.");
        return;
      }

      handleReset();
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div className={styles.modalCardWide} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h3 className={styles.modalTitle}>{initial ? "Editar tarifa" : "Nueva tarifa"}</h3>
            <p className={styles.modalSubtitle}>Catálogo oficial de costos y recargos de confección</p>
          </div>
          <button type="button" className={styles.modalCloseButton} onClick={handleReset} aria-label="Cerrar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className={styles.modalErrorBanner} role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.modalForm}>
          <div className={styles.formField}>
            <label htmlFor="tarifa-tipo">Tipo *</label>
            <Select
              id="tarifa-tipo"
              required
              value={tipo}
              onChange={(valor) => {
                setTipo(valor);
                setConcepto("");
              }}
              disabled={Boolean(initial)}
              className={styles.formInput}
            >
              {TIPOS_TARIFA.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>

          <div className={styles.formField}>
            <label htmlFor="tarifa-concepto">Concepto *</label>
            <Select
              id="tarifa-concepto"
              required
              value={concepto}
              onChange={(valor) => setConcepto(valor)}
              disabled={Boolean(initial)}
              className={styles.formInput}
            >
              <option value="">Selecciona un concepto</option>
              {initial && !opcionesUnicas.some((o) => o.codigo === concepto) && <option value={concepto}>{concepto}</option>}
              {opcionesUnicas.map((o) => (
                <option key={o.codigo} value={o.codigo}>
                  {o.etiqueta} ({o.codigo})
                </option>
              ))}
            </Select>
          </div>

          <div className={styles.twoColsLayout} style={{ gap: "12px" }}>
            <div className={styles.formField}>
              <label htmlFor="tarifa-valor">Valor (S/) *</label>
              <input
                id="tarifa-valor"
                type="number"
                required
                min="0"
                step="0.01"
                placeholder="Ej: 45.00 (0 para base sin recargo)"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                disabled={Boolean(initial)}
                className={styles.formInput}
              />
            </div>

            <div className={styles.formField}>
              <label htmlFor="tarifa-nota">Nota (Opcional)</label>
              <input
                id="tarifa-nota"
                type="text"
                placeholder="Ej: Tarifa base para kit completo"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                className={styles.formInput}
              />
            </div>
          </div>

          {usaBase && (
            <div className={styles.formField}>
              <label htmlFor="tarifa-base">Base de cálculo *</label>
              <Select
                id="tarifa-base"
                value={base}
                onChange={(valor) => setBase(valor as BaseTarifa)}
                disabled={Boolean(initial)}
                className={styles.formInput}
              >
                {Object.entries(ETIQUETA_BASE_TARIFA).map(([valorBase, etiqueta]) => (
                  <option key={valorBase} value={valorBase}>
                    {etiqueta}
                  </option>
                ))}
              </Select>
              <small>
                {base === "PRENDA"
                  ? "Se cobra una vez por cada producto al que aplica el recargo."
                  : "Se cobra por cada camiseta incluida. Si el producto no tiene camisetas, no se aplica."}
              </small>
            </div>
          )}

          <div className={styles.twoColsLayout} style={{ gap: "12px" }}>
            <div className={styles.formField}>
              <label htmlFor="tarifa-desde">Vigencia desde *</label>
              <CampoFecha
                id="tarifa-desde"
                required
                value={vigenteDesde}
                onChange={(e) => setVigenteDesde(e.target.value)}
                disabled={Boolean(initial)}
                className={styles.formInput}
              />
            </div>

            <div className={styles.formField}>
              <label htmlFor="tarifa-hasta">Vigencia hasta (Opcional)</label>
              <CampoFecha
                id="tarifa-hasta"
                value={vigenteHasta}
                onChange={(e) => setVigenteHasta(e.target.value)}
                className={styles.formInput}
              />
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button type="button" className={styles.modalCancelButton} onClick={handleReset} disabled={isPending}>
              Cancelar
            </button>
            <button type="submit" className={styles.modalSubmitButton} disabled={isPending}>
              {isPending ? "Guardando…" : initial ? "Guardar cambios" : "Crear tarifa"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
