"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Pencil, Plus, Save, Trash2 } from "lucide-react";
import type { AtributoCatalogo } from "@/lib/catalogos/types";
import {
  actionActualizarExcepcion,
  actionCrearExcepcion,
  actionEliminarExcepcion,
} from "../actions/lista-prendas.actions";
import type {
  DisenoRespuesta,
  ExcepcionEnGrupoRespuesta,
  PrendaEnGrupoRespuesta,
} from "../api/lista-prendas.api";
import { valorConfigurado } from "../utils/valorDiseno";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import { CabeceraPrendaModal } from "./CabeceraPrendaModal";
import styles from "./lista-prendas.module.css";

import { Select } from "@/components/ui/Select/Select";
interface ModalExcepcionesProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  prenda: PrendaEnGrupoRespuesta;
  atributos: AtributoCatalogo[];
  diseno?: DisenoRespuesta | null;
  onGuardado?: () => void;
}

export function ModalExcepciones({
  isOpen,
  onClose,
  pedidoId,
  prenda,
  atributos,
  diseno = null,
  onGuardado,
}: ModalExcepcionesProps) {
  const [atributoId, setAtributoId] = useState(atributos[0]?.id ?? "");
  const [valorAtributoId, setValorAtributoId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [excepcionAEditar, setExcepcionAEditar] =
    useState<ExcepcionEnGrupoRespuesta | null>(null);
  const [valorEdicionId, setValorEdicionId] = useState("");
  const [motivoEdicion, setMotivoEdicion] = useState("");
  const [error, setError] = useState<string | null>(null);
  // El formulario solo se muestra abierto cuando la prenda aún no tiene excepciones.
  const [formAbierto, setFormAbierto] = useState(prenda.excepciones.length === 0);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  if (!isOpen) return null;

  const atributoSeleccionado = atributos.find((a) => a.id === atributoId);
  const delDisenoNuevo = valorConfigurado(diseno, atributoId);
  // Un valor igual al del diseño no sería un cambio, así que no se ofrece.
  const valoresDisponibles = (atributoSeleccionado?.valores ?? []).filter((v) => v.id !== delDisenoNuevo?.id);
  const atributoEdicion = atributos.find(
    (atributo) => atributo.id === excepcionAEditar?.atributoId,
  );
  const delDisenoEdicion = valorConfigurado(diseno, excepcionAEditar?.atributoId ?? "");

  function iniciarEdicion(excepcion: ExcepcionEnGrupoRespuesta) {
    setError(null);
    setExcepcionAEditar(excepcion);
    setValorEdicionId(excepcion.valorAtributoId);
    setMotivoEdicion(excepcion.motivo ?? "");
  }

  function cancelarEdicion() {
    setExcepcionAEditar(null);
    setValorEdicionId("");
    setMotivoEdicion("");
  }

  function handleActualizar(e: React.FormEvent) {
    e.preventDefault();
    if (!excepcionAEditar || !valorEdicionId) return;

    setError(null);
    startTransition(async () => {
      const res = await actionActualizarExcepcion(
        pedidoId,
        excepcionAEditar.id,
        {
          valorAtributoId: valorEdicionId,
          motivo: motivoEdicion.trim(),
        },
      );

      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        cancelarEdicion();
        onGuardado?.();
      } else {
        setError(res.error ?? "No se pudo actualizar la excepción.");
      }
    });
  }

  function handleAgregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!atributoId || !valorAtributoId) {
      setError("Debes seleccionar un atributo y un valor de excepción.");
      return;
    }

    startTransition(async () => {
      const res = await actionCrearExcepcion(pedidoId, {
        prendaId: prenda.id,
        atributoId,
        valorAtributoId,
        motivo: motivo.trim() || undefined,
      });

      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        setMotivo("");
        setValorAtributoId("");
        setFormAbierto(false);
        onGuardado?.();
      } else {
        setError(res.error ?? "No se pudo registrar la excepción.");
      }
    });
  }

  function handleEliminar(excepcionId: string) {
    setError(null);
    startTransition(async () => {
      const res = await actionEliminarExcepcion(pedidoId, excepcionId);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        if (excepcionAEditar?.id === excepcionId) cancelarEdicion();
        onGuardado?.();
      } else {
        setError(res.error ?? "No se pudo eliminar la excepción.");
      }
    });
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <CabeceraPrendaModal
          titulo="Excepciones de prenda"
          descripcion="Cambios de atributos solo para esta prenda; lo demás sigue el diseño."
          prenda={prenda}
          onClose={onClose}
        />

        <div className={styles.modalBody}>
          {error && <div className={styles.errorText}>{error}</div>}

          <div>
            <span className={styles.label}>Excepciones actuales</span>
            {prenda.excepciones.length === 0 ? (
              <p className={styles.hintText} style={{ marginTop: "0.25rem" }}>
                Esta prenda no tiene excepciones. Toma todos los atributos del diseño asignado.
              </p>
            ) : (
              <div className={styles.listaItems}>
                {prenda.excepciones.map((exc: ExcepcionEnGrupoRespuesta) => {
                  const delDiseno = valorConfigurado(diseno, exc.atributoId);
                  return (
                    <div key={exc.id} className={styles.itemModal}>
                      <div className={styles.itemInfo}>
                        <strong className={styles.itemTitulo}>{exc.atributoNombre}</strong>
                        <div className={styles.itemCambio}>
                          {delDiseno && (
                            <>
                              <span className={styles.itemAntes} title="Valor del diseño">{delDiseno.etiqueta}</span>
                              <ArrowRight size={14} aria-label="cambia a" />
                            </>
                          )}
                          <span className={styles.itemAhora}>{exc.valorEtiqueta}</span>
                        </div>
                        {exc.motivo && <p className={styles.itemMotivo}>“{exc.motivo}”</p>}
                      </div>
                      <div className={styles.itemAcciones}>
                        <button
                          type="button"
                          className={styles.btnIcon}
                          onClick={() => iniciarEdicion(exc)}
                          disabled={isPending}
                          title="Editar excepción"
                          aria-label={`Editar ${exc.atributoNombre}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className={styles.btnIcon}
                          style={{ color: "#ef4444" }}
                          onClick={() => handleEliminar(exc.id)}
                          disabled={isPending}
                          title="Eliminar excepción"
                          aria-label={`Eliminar ${exc.atributoNombre}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {excepcionAEditar && (
            <form onSubmit={handleActualizar} className={styles.formNuevo}>
              <span className={styles.label}>
                Editar excepción: {excepcionAEditar.atributoNombre}
              </span>
              {delDisenoEdicion && (
                <span className={styles.hintDiseno}>El diseño usa: {delDisenoEdicion.etiqueta}</span>
              )}

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="exc-editar-valor">
                  Valor específico
                </label>
                <Select
                  id="exc-editar-valor"
                  className={styles.select}
                  value={valorEdicionId}
                  onChange={(valor) => setValorEdicionId(valor)}
                  required
                >
                  <option value="">(Selecciona valor)</option>
                  {(atributoEdicion?.valores ?? [])
                    .filter((valor) => valor.id !== delDisenoEdicion?.id)
                    .map((valor) => (
                      <option key={valor.id} value={valor.id}>
                        {valor.etiqueta}
                      </option>
                    ))}
                </Select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="exc-editar-motivo">
                  Motivo
                </label>
                <input
                  id="exc-editar-motivo"
                  className={styles.input}
                  type="text"
                  value={motivoEdicion}
                  onChange={(e) => setMotivoEdicion(e.target.value)}
                />
              </div>

              <div className={styles.accionesForm}>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnOutline}`}
                  onClick={cancelarEdicion}
                  disabled={isPending}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  disabled={isPending || !valorEdicionId}
                >
                  <Save size={16} /> {isPending ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          )}

          {!formAbierto ? (
            <div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnOutline}`}
                onClick={() => setFormAbierto(true)}
              >
                <Plus size={16} /> Agregar excepción
              </button>
            </div>
          ) : (
            <form onSubmit={handleAgregar} className={styles.formNuevo}>
              <div className={styles.formNuevoCabecera}>
                <span className={styles.label}>Nueva excepción</span>
                {prenda.excepciones.length > 0 && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSm} ${styles.btnOutline}`}
                    onClick={() => setFormAbierto(false)}
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="exc-atributo">
                    Atributo
                  </label>
                  <Select
                    id="exc-atributo"
                    className={styles.select}
                    value={atributoId}
                    onChange={(valor) => {
                      setAtributoId(valor);
                      setValorAtributoId("");
                    }}
                  >
                    {atributos.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </Select>
                  {delDisenoNuevo && (
                    <span className={styles.hintDiseno}>El diseño usa: {delDisenoNuevo.etiqueta}</span>
                  )}
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="exc-valor">
                    Valor específico
                  </label>
                  <Select
                    id="exc-valor"
                    className={styles.select}
                    value={valorAtributoId}
                    onChange={(valor) => setValorAtributoId(valor)}
                    required
                  >
                    <option value="">(Selecciona valor)</option>
                    {valoresDisponibles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.etiqueta}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="exc-motivo">
                  Motivo de la excepción
                </label>
                <input
                  id="exc-motivo"
                  className={styles.input}
                  type="text"
                  placeholder="Ej. Solicitud directa del cliente por alergia a tela estándar"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
              </div>

              <div className={styles.accionesForm}>
                <button
                  type="submit"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  disabled={isPending || !valorAtributoId}
                >
                  <Plus size={16} /> Agregar excepción
                </button>
              </div>
            </form>
          )}
        </div>

        <div className={styles.modalFooter}>
          <button type="button" className={`${styles.btn} ${styles.btnOutline}`} onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
