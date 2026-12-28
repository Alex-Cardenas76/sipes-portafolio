"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Layers, X } from "lucide-react";
import { actionObtenerValoresEfectivos } from "../actions/lista-prendas.actions";
import type {
  PrendaEnGrupoRespuesta,
  ValorEfectivoPrendaRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

interface ModalValoresEfectivosProps {
  isOpen: boolean;
  onClose: () => void;
  prenda: PrendaEnGrupoRespuesta;
}

interface EstadoConsulta {
  loading: boolean;
  error: string | null;
  valores: ValorEfectivoPrendaRespuesta[];
}

function ModalValoresEfectivosContent({
  onClose,
  prenda,
}: Omit<ModalValoresEfectivosProps, "isOpen">) {
  const [estado, setEstado] = useState<EstadoConsulta>({
    loading: true,
    error: null,
    valores: [],
  });
  const redirigirSiSesionExpirada = useSesionExpirada();

  useEffect(() => {
    let activo = true;

    actionObtenerValoresEfectivos(prenda.id)
      .then((res) => {
        if (activo) {
          if (redirigirSiSesionExpirada(res)) return;

          if (res.ok && res.data) {
            setEstado({
              loading: false,
              error: null,
              valores: res.data.valores ?? [],
            });
          } else {
            setEstado({
              loading: false,
              error: res.error ?? "No se pudieron consultar los valores efectivos.",
              valores: [],
            });
          }
        }
      })
      .catch((err) => {
        if (activo) {
          setEstado({
            loading: false,
            error:
              err instanceof Error
                ? err.message
                : "No se pudieron consultar los valores efectivos.",
            valores: [],
          });
        }
      });

    return () => {
      activo = false;
    };
  }, [prenda.id, redirigirSiSesionExpirada]);

  return (
    <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
      <div className={styles.modalHeader}>
        <div>
          <h2 className={styles.modalTitle}>Valores efectivos de la prenda</h2>
          <span className={styles.subtitle}>
            Prenda #{prenda.numero || "S/N"} ({prenda.nombreEnPrenda || "Sin apodo"}) - Resuelve la combinación de diseño y excepciones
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

      <div className={styles.modalBody}>
        {estado.loading ? (
          <p className={styles.hintText}>Calculando valores efectivos...</p>
        ) : estado.error ? (
          <div className={styles.alertCard}>
            <AlertCircle size={18} />
            <span>{estado.error}</span>
          </div>
        ) : estado.valores.length === 0 ? (
          <div className={styles.emptyState}>
            <Layers className={styles.emptyIcon} />
            <p>No se encontraron atributos técnicos configurados para esta prenda.</p>
          </div>
        ) : (
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Atributo</th>
                  <th className={styles.th}>Valor final</th>
                  <th className={styles.th}>Origen</th>
                </tr>
              </thead>
              <tbody>
                {estado.valores.map((v) => (
                  <tr key={v.atributoId} className={styles.tr}>
                    <td className={styles.td}>
                      <strong>{v.atributoNombre}</strong>
                    </td>
                    <td className={styles.td}>
                      {v.valorEtiqueta} ({v.valorCodigo})
                    </td>
                    <td className={styles.td}>
                      {v.fuente === "EXCEPCION" ? (
                        <span className={`${styles.badge} ${styles.badgeWarning}`}>
                          Excepción de prenda
                        </span>
                      ) : v.fuente === "GRUPO" ? (
                        <span className={`${styles.badge} ${styles.badgeBlue}`}>
                          Corte del grupo
                        </span>
                      ) : v.fuente === "PRENDA" ? (
                        <span className={`${styles.badge} ${styles.badgeBlue}`}>Corte de la prenda</span>
                      ) : (
                        <span className={`${styles.badge} ${styles.badgeDefault}`}>
                          Diseño general
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.modalFooter}>
        <button type="button" className={styles.btnPrimary} onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  );
}

export function ModalValoresEfectivos(props: ModalValoresEfectivosProps) {
  if (!props.isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <ModalValoresEfectivosContent
        key={props.prenda.id}
        onClose={props.onClose}
        prenda={props.prenda}
      />
    </div>
  );
}
