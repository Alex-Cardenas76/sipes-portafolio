"use client";

import { useState, useTransition } from "react";
import { formatDateTimeLima } from "@/lib/format/date";
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link as LinkIcon,
  Lock,
  ShieldOff,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  actionCrearEnlaceCliente,
  actionRevocarEnlaceCliente,
} from "../actions/lista-prendas.actions";
import type { EnlaceClienteCreadoRespuesta } from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./modalEnlaceCliente.module.css";

interface ModalEnlaceClienteProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
}

export function ModalEnlaceCliente({
  isOpen,
  onClose,
  pedidoId,
  }: ModalEnlaceClienteProps) {
  const [enlace, setEnlace] = useState<EnlaceClienteCreadoRespuesta | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmarGenerar, setConfirmarGenerar] = useState(false);
  const [confirmarRevocar, setConfirmarRevocar] = useState(false);
  const [revocado, setRevocado] = useState(false);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  if (!isOpen) return null;

  function handleGenerar() {
    setError(null);
    startTransition(async () => {
      const res = await actionCrearEnlaceCliente(pedidoId);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok && res.data) {
        setEnlace(res.data);
        setConfirmarGenerar(false);
        setRevocado(false);
      } else {
        setError(res.error ?? "No se pudo generar el enlace para el cliente.");
      }
    });
  }

  function handleRevocar() {
    setError(null);
    startTransition(async () => {
      const res = await actionRevocarEnlaceCliente(pedidoId);
      if (redirigirSiSesionExpirada(res)) return;

      if (res.ok) {
        setEnlace(null);
        setConfirmarRevocar(false);
        setRevocado(true);
      } else {
        setError(res.error ?? "No se pudo revocar el enlace.");
      }
    });
  }

  async function copiarAlPortapapeles() {
    if (!enlace?.url) return;
    try {
      await navigator.clipboard.writeText(enlace.url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Fallback
    }
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="titulo-enlace-cliente">
        <div className={styles.header}>
          <span className={styles.headerIcono}><LinkIcon size={22} aria-hidden="true" /></span>
          <div className={styles.headerTexto}>
            <h2 id="titulo-enlace-cliente" className={styles.titulo}>Enlace público para el cliente</h2>
            <p className={styles.subtitulo}>Permite al cliente completar su lista de participantes sin iniciar sesión</p>
          </div>
          <button type="button" className={styles.cerrar} onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className={styles.cuerpo}>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          {revocado && !enlace && <p role="status" className={styles.aviso}><ShieldOff size={16} aria-hidden="true" /> El enlace anterior fue revocado y ya no funciona.</p>}

          {enlace ? (
            <>
              <span className={styles.exito}>
                <span className={styles.exitoPunto}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>
                ¡Enlace emitido correctamente!
              </span>

              <div className={styles.campo}>
                <label className={styles.etiqueta} htmlFor="url-enlace-cliente">Dirección web (URL del cliente)</label>
                <div className={styles.grupoUrl}>
                  <input id="url-enlace-cliente" type="text" className={styles.url} value={enlace.url} readOnly onFocus={(e) => e.currentTarget.select()} />
                  <button type="button" className={`${styles.copiar} ${copiado ? styles.copiarOk : ""}`} onClick={copiarAlPortapapeles}>
                    {copiado ? <Check size={16} /> : <Copy size={16} />}
                    {copiado ? "¡Copiado!" : "Copiar"}
                  </button>
                </div>
                <p className={styles.ayuda}>Comparte este enlace con el cliente o encargado del pedido.</p>
              </div>

              {confirmarRevocar && (
                <div className={styles.revocar} role="alertdialog" aria-labelledby="titulo-revocar-enlace">
                  <div className={styles.confirmarCabecera}>
                    <span className={styles.revocarIcono}><ShieldOff size={18} aria-hidden="true" /></span>
                    <div>
                      <strong id="titulo-revocar-enlace">¿Revocar este enlace?</strong>
                      <p>El cliente ya no podrá abrirlo ni completar la lista. Para que vuelva a participar tendrás que generar un enlace nuevo.</p>
                    </div>
                  </div>
                  <div className={styles.pieDerecha}>
                    <button type="button" className={`${styles.boton} ${styles.secundario}`} onClick={() => setConfirmarRevocar(false)} disabled={isPending}>
                      Mantener enlace
                    </button>
                    <button type="button" className={`${styles.boton} ${styles.peligroSolido}`} onClick={handleRevocar} disabled={isPending}>
                      {isPending ? "Revocando..." : "Sí, revocar"}
                    </button>
                  </div>
                </div>
              )}

              <p className={styles.vigenciaTitulo}>Avisos de vigencia y seguridad:</p>
              <ul className={styles.vigencia}>
                <li>
                  <ShieldAlert size={16} className={styles.vigenciaIcono} aria-hidden="true" />
                  <span>El código secreto (token) se muestra <strong>una sola vez</strong>. Cópialo antes de cerrar.</span>
                </li>
                <li>
                  <Clock size={16} className={styles.vigenciaIcono} aria-hidden="true" />
                  <span>Vence automáticamente en <strong>7 días</strong> ({formatDateTimeLima(enlace.expiraEn)}).</span>
                </li>
                <li>
                  <Lock size={16} className={styles.vigenciaIcono} aria-hidden="true" />
                  <span>Al cerrar la lista de prendas (por el cliente o por recepción), el enlace se revoca por sí solo.</span>
                </li>
              </ul>
            </>
          ) : (
            <>
              <p className={styles.intro}>
                El enlace del cliente permite que el responsable del colegio, empresa o club ingrese y revise los nombres, tallas y números desde su teléfono o computadora.
              </p>

              {confirmarGenerar ? (
                <div className={styles.confirmar}>
                  <div className={styles.confirmarCabecera}>
                    <AlertTriangle size={20} style={{ flexShrink: 0 }} aria-hidden="true" />
                    <div>
                      <strong>¿Emitir un nuevo enlace?</strong>
                      <p>Si existía un enlace anterior generado previamente, será revocado de inmediato y dejará de funcionar.</p>
                    </div>
                  </div>
                  <div className={styles.pieDerecha}>
                    <button type="button" className={`${styles.boton} ${styles.secundario}`} onClick={() => setConfirmarGenerar(false)}>
                      Cancelar
                    </button>
                    <button type="button" className={`${styles.boton} ${styles.primario}`} onClick={handleGenerar} disabled={isPending}>
                      {isPending ? "Generando..." : "Sí, generar nuevo enlace"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.centro}>
                  <button type="button" className={`${styles.boton} ${styles.primario}`} onClick={() => setConfirmarGenerar(true)}>
                    <LinkIcon size={16} /> Generar enlace de cliente
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className={styles.pie}>
          {enlace && !confirmarRevocar && (
            <button type="button" className={`${styles.boton} ${styles.peligro}`} onClick={() => { setError(null); setConfirmarRevocar(true); }}>
              Revocar enlace activo
            </button>
          )}
          <div className={styles.pieDerecha}>
            {enlace && (
              <a href={enlace.url} target="_blank" rel="noopener noreferrer" className={`${styles.boton} ${styles.secundario}`}>
                <ExternalLink size={16} /> Abrir enlace en pestaña nueva
              </a>
            )}
            <button type="button" className={`${styles.boton} ${styles.secundario}`} onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
