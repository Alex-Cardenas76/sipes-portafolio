"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, X } from "lucide-react";
import type { UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import { actionAplicarPersonalizacionGrupo } from "../actions/lista-prendas.actions";
import type {
  AplicacionPersonalizacionGrupoRespuesta,
  DisenoRespuesta,
  GrupoRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

import { Select } from "@/components/ui/Select/Select";
interface ModalPersonalizacionMasivaProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  grupo: GrupoRespuesta;
  ubicaciones: UbicacionPersonalizacionCatalogo[];
  disenos: DisenoRespuesta[];
  onAplicado?: () => void;
}

export function ModalPersonalizacionMasiva({
  isOpen,
  onClose,
  pedidoId,
  grupo,
  ubicaciones,
  disenos,
  onAplicado,
}: ModalPersonalizacionMasivaProps) {
  const ubicacionesCompatibles = ubicaciones.filter(
    (u) =>
      !u.tiposProductoIds ||
      u.tiposProductoIds.length === 0 ||
      (grupo.productosPermitidosIds?.length ? grupo.productosPermitidosIds : [grupo.tipoProductoId])
        .some((id) => u.tiposProductoIds.includes(id)),
  );

  const [ubicacionId, setUbicacionId] = useState(ubicacionesCompatibles[0]?.id ?? "");
  const [contenido, setContenido] = useState("");
  const [disenoId, setDisenoId] = useState("");
  const [reemplazar, setReemplazar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<AplicacionPersonalizacionGrupoRespuesta | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResultado(null);

    const texto = contenido.trim();
    if (!ubicacionId || !texto) {
      setError("Debes seleccionar una ubicación y escribir el texto.");
      return;
    }

    startTransition(async () => {
      const res = await actionAplicarPersonalizacionGrupo(pedidoId, grupo.id, {
        ubicacionId,
        contenido: texto,
        disenoId: disenoId || undefined,
        reemplazar,
      });

      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok && res.data) {
        setResultado(res.data);
        onAplicado?.();
      } else {
        setError(res.error ?? "No se pudo aplicar la personalización masiva.");
      }
    });
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>Personalización masiva</h2>
            <span className={styles.subtitle}>
              Aplica un texto en una ubicación a todas las prendas del grupo{" "}
              <strong>{grupo.nombre}</strong>
            </span>
          </div>
          <button
            type="button"
            className={styles.btnIcon}
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.modalBody}>
            {error && <div className={styles.errorText}>{error}</div>}

            {resultado && (
              <div
                className={styles.banner}
                style={{
                  backgroundColor: "#ecfdf5",
                  borderColor: "#a7f3d0",
                  color: "#065f46",
                }}
              >
                <div className={styles.bannerContent}>
                  <CheckCircle2 size={20} />
                  <div>
                    <strong>Personalización aplicada con éxito:</strong>
                    <div style={{ marginTop: "0.25rem", fontSize: "0.8125rem" }}>
                      • <strong>{resultado.creadas}</strong> prendas recibieron la nueva personalización.
                      <br />
                      • <strong>{resultado.actualizadas}</strong> prendas fueron actualizadas (reemplazadas).
                      <br />
                      • <strong>{resultado.omitidas}</strong> prendas fueron omitidas por ya tener contenido.
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="masiva-ubicacion">
                Ubicación *
              </label>
              <Select
                id="masiva-ubicacion"
                className={styles.select}
                value={ubicacionId}
                onChange={(valor) => setUbicacionId(valor)}
                required
              >
                {ubicacionesCompatibles.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.etiqueta}
                  </option>
                ))}
              </Select>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="masiva-contenido">
                Texto a estampar *
              </label>
              <input
                id="masiva-contenido"
                className={styles.input}
                type="text"
                placeholder="Ej. PROMOCIÓN 2026"
                value={contenido}
                onChange={(e) => setContenido(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="masiva-diseno">
                Filtrar por diseño (opcional)
              </label>
              <Select
                id="masiva-diseno"
                className={styles.select}
                value={disenoId}
                onChange={(valor) => setDisenoId(valor)}
              >
                <option value="">(Todas las prendas del grupo)</option>
                {disenos.map((d) => (
                  <option key={d.id} value={d.id}>
                    Solo prendas con diseño: {d.nombre} ({d.tipoJugador === "ARQUERO" ? "Arquero" : "Jugador"})
                  </option>
                ))}
              </Select>
              <span className={styles.hintText}>
                Si se elige un diseño, solo las prendas asociadas a ese diseño recibirán el texto.
              </span>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={reemplazar}
                  onChange={(e) => setReemplazar(e.target.checked)}
                />
                <span>
                  <strong>Reemplazar contenido existente:</strong> Si una prenda ya tiene un texto en esta ubicación, sobreescribirlo. Si no se marca, se omitirá.
                </span>
              </label>
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.btnOutline}
              onClick={onClose}
              disabled={isPending}
            >
              {resultado ? "Cerrar" : "Cancelar"}
            </button>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={isPending || !contenido.trim()}
            >
              {isPending ? "Aplicando..." : "Aplicar a todo el grupo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
