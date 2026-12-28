"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Save, Trash2 } from "lucide-react";
import type { UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import {
  actionActualizarPersonalizacion,
  actionCrearPersonalizacion,
  actionEliminarPersonalizacion,
} from "../actions/lista-prendas.actions";
import type {
  PersonalizacionEnGrupoRespuesta,
  PrendaEnGrupoRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import { CabeceraPrendaModal } from "./CabeceraPrendaModal";
import styles from "./lista-prendas.module.css";

import { Select } from "@/components/ui/Select/Select";
interface ModalPersonalizacionesProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  prenda: PrendaEnGrupoRespuesta;
  tipoProductoId: string;
  ubicaciones: UbicacionPersonalizacionCatalogo[];
  onGuardado?: () => void;
}

export function ModalPersonalizaciones({
  isOpen,
  onClose,
  pedidoId,
  prenda,
  tipoProductoId,
  ubicaciones,
  onGuardado,
}: ModalPersonalizacionesProps) {
  const ubicacionesCompatibles = ubicaciones.filter(
    (u) => !u.tiposProductoIds || u.tiposProductoIds.length === 0 || u.tiposProductoIds.includes(tipoProductoId),
  );

  const [ubicacionId, setUbicacionId] = useState(ubicacionesCompatibles[0]?.id ?? "");
  const [contenido, setContenido] = useState("");
  const [personalizacionAEditar, setPersonalizacionAEditar] =
    useState<PersonalizacionEnGrupoRespuesta | null>(null);
  const [ubicacionEdicionId, setUbicacionEdicionId] = useState("");
  const [contenidoEdicion, setContenidoEdicion] = useState("");
  const [error, setError] = useState<string | null>(null);
  // El formulario solo se muestra abierto cuando la prenda aún no tiene personalizaciones.
  const [formAbierto, setFormAbierto] = useState(prenda.personalizaciones.length === 0);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  if (!isOpen) return null;

  function iniciarEdicion(personalizacion: PersonalizacionEnGrupoRespuesta) {
    setError(null);
    setPersonalizacionAEditar(personalizacion);
    setUbicacionEdicionId(personalizacion.ubicacionId);
    setContenidoEdicion(personalizacion.contenido);
  }

  function cancelarEdicion() {
    setPersonalizacionAEditar(null);
    setUbicacionEdicionId("");
    setContenidoEdicion("");
  }

  function handleActualizar(e: React.FormEvent) {
    e.preventDefault();
    const texto = contenidoEdicion.trim();

    if (!personalizacionAEditar || !ubicacionEdicionId || !texto) {
      setError("Debes seleccionar una ubicación e ingresar el contenido.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const res = await actionActualizarPersonalizacion(
        pedidoId,
        personalizacionAEditar.id,
        {
          ubicacionId: ubicacionEdicionId,
          contenido: texto,
        },
      );

      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        cancelarEdicion();
        onGuardado?.();
      } else {
        setError(res.error ?? "No se pudo actualizar la personalización.");
      }
    });
  }

  function handleAgregar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const texto = contenido.trim();
    if (!ubicacionId || !texto) {
      setError("Debes seleccionar una ubicación e ingresar el contenido.");
      return;
    }

    startTransition(async () => {
      const res = await actionCrearPersonalizacion(pedidoId, {
        prendaId: prenda.id,
        ubicacionId,
        contenido: texto,
      });

      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        setContenido("");
        setFormAbierto(false);
        onGuardado?.();
      } else {
        setError(res.error ?? "No se pudo registrar la personalización.");
      }
    });
  }

  function handleEliminar(personalizacionId: string) {
    setError(null);
    startTransition(async () => {
      const res = await actionEliminarPersonalizacion(pedidoId, personalizacionId);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        if (personalizacionAEditar?.id === personalizacionId) cancelarEdicion();
        onGuardado?.();
      } else {
        setError(res.error ?? "No se pudo eliminar la personalización.");
      }
    });
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <CabeceraPrendaModal
          titulo="Personalizaciones de prenda"
          descripcion="Textos y estampados por ubicación."
          prenda={prenda}
          onClose={onClose}
        />

        <div className={styles.modalBody}>
          {error && <div className={styles.errorText}>{error}</div>}

          <div>
            <span className={styles.label}>Personalizaciones actuales</span>
            {prenda.personalizaciones.length === 0 ? (
              <p className={styles.hintText} style={{ marginTop: "0.25rem" }}>
                Esta prenda no tiene personalizaciones asignadas.
              </p>
            ) : (
              <div className={styles.listaItems}>
                {prenda.personalizaciones.map((p: PersonalizacionEnGrupoRespuesta) => (
                  <div key={p.id} className={styles.itemModal}>
                    <div className={styles.itemInfo}>
                      <span className={styles.itemEtiqueta}>{p.ubicacionNombre}</span>
                      <span className={styles.itemValor}>{p.contenido}</span>
                    </div>
                    <div className={styles.itemAcciones}>
                      <button
                        type="button"
                        className={styles.btnIcon}
                        onClick={() => iniciarEdicion(p)}
                        disabled={isPending}
                        title="Editar personalización"
                        aria-label={`Editar ${p.ubicacionNombre}`}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className={styles.btnIcon}
                        style={{ color: "#ef4444" }}
                        onClick={() => handleEliminar(p.id)}
                        disabled={isPending}
                        title="Eliminar personalización"
                        aria-label={`Eliminar ${p.ubicacionNombre}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {personalizacionAEditar && (
            <form onSubmit={handleActualizar} className={styles.formNuevo}>
              <span className={styles.label}>Editar personalización</span>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="pers-editar-ubicacion">
                    Ubicación
                  </label>
                  <Select
                    id="pers-editar-ubicacion"
                    className={styles.select}
                    value={ubicacionEdicionId}
                    onChange={(valor) => setUbicacionEdicionId(valor)}
                    required
                  >
                    {ubicacionesCompatibles.map((ubicacion) => (
                      <option key={ubicacion.id} value={ubicacion.id}>
                        {ubicacion.etiqueta}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="pers-editar-contenido">
                    Texto / Contenido
                  </label>
                  <input
                    id="pers-editar-contenido"
                    className={styles.input}
                    type="text"
                    value={contenidoEdicion}
                    onChange={(e) => setContenidoEdicion(e.target.value)}
                    required
                  />
                </div>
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
                  disabled={isPending || !ubicacionEdicionId || !contenidoEdicion.trim()}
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
                <Plus size={16} /> Agregar personalización
              </button>
            </div>
          ) : (
            <form onSubmit={handleAgregar} className={styles.formNuevo}>
              <div className={styles.formNuevoCabecera}>
                <span className={styles.label}>Nueva personalización</span>
                {prenda.personalizaciones.length > 0 && (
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
                  <label className={styles.label} htmlFor="pers-ubicacion">
                    Ubicación
                  </label>
                  <Select
                    id="pers-ubicacion"
                    className={styles.select}
                    value={ubicacionId}
                    onChange={(valor) => setUbicacionId(valor)}
                  >
                    {ubicacionesCompatibles.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.etiqueta}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="pers-contenido">
                    Texto / Contenido
                  </label>
                  <input
                    id="pers-contenido"
                    className={styles.input}
                    type="text"
                    placeholder="Ej. COLEGIO SAN AGUSTÍN"
                    value={contenido}
                    onChange={(e) => setContenido(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.accionesForm}>
                <button
                  type="submit"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  disabled={isPending || !contenido.trim()}
                >
                  <Plus size={16} /> Agregar personalización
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
