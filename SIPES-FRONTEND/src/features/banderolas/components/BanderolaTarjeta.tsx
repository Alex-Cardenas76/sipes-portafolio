"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionGuardarBanderola, actionReferenciaBanderola } from "../actions/banderolas.actions";
import type { Banderola } from "../api/banderolas.api";
import { ETIQUETA_ESTADO_BANDEROLA } from "../utils/estado";
import styles from "./banderolas.module.css";

const LIMITE_REFERENCIA_BYTES = 3 * 1024 * 1024;
const TIPOS_REFERENCIA = ["image/png", "image/jpeg", "image/webp"];

const CLASE_ESTADO: Record<Banderola["estado"], string> = {
  EN_ESPERA_DE_REFERENCIA: styles.estadoEspera,
  REFERENCIA_LISTA: styles.estadoLista,
  PARTE_REGISTRADA: styles.estadoParte,
};

interface BanderolaTarjetaProps {
  pedidoId: string;
  banderola: Banderola;
  puedeEditar: boolean;
  puedeVerReferencia: boolean;
  bloqueo: string | null;
}

export function BanderolaTarjeta({ pedidoId, banderola, puedeEditar, puedeVerReferencia, bloqueo }: BanderolaTarjetaProps) {
  const router = useRouter();
  const [contenido, setContenido] = useState(banderola.contenido ?? "");
  const [referencia, setReferencia] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, iniciarTransicion] = useTransition();
  const editable = puedeEditar && bloqueo === null;

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    setGuardado(false);
    const texto = contenido.trim();
    if (!texto && !referencia) {
      setError("Escribe el contenido o adjunta la imagen de referencia.");
      return;
    }
    if (referencia) {
      if (!TIPOS_REFERENCIA.includes(referencia.type)) return setError("La referencia debe ser PNG, JPG o WEBP.");
      if (referencia.size > LIMITE_REFERENCIA_BYTES) return setError("La referencia supera el límite de 3 MB.");
    }
    const datos = new FormData();
    if (texto) datos.set("contenido", texto);
    if (referencia) datos.set("referencia", referencia);
    iniciarTransicion(async () => {
      const resultado = await actionGuardarBanderola(pedidoId, banderola.numero, datos);
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar la banderola.");
        return;
      }
      setReferencia(null);
      setGuardado(true);
      router.refresh();
    });
  }

  function verReferencia() {
    setError(null);
    const ventana = window.open("", "_blank");
    if (ventana) ventana.opener = null;
    iniciarTransicion(async () => {
      const resultado = await actionReferenciaBanderola(pedidoId, banderola.numero);
      if (!resultado.ok || !resultado.data) {
        ventana?.close();
        setError(resultado.error ?? "No se pudo obtener la referencia.");
        return;
      }
      if (ventana) ventana.location.href = resultado.data.url;
    });
  }

  return (
    <article className={styles.tarjeta}>
      <div className={styles.tarjetaCabecera}>
        <span className={styles.nombre}>Banderola {banderola.numero}</span>
        <span className={`${styles.estado} ${CLASE_ESTADO[banderola.estado]}`}>{ETIQUETA_ESTADO_BANDEROLA[banderola.estado]}</span>
      </div>

      {editable ? (
        <form className={styles.lista} onSubmit={guardar}>
          <div className={styles.campo}>
            <label htmlFor={`banderola-contenido-${banderola.numero}`}>Contenido o elementos que lleva</label>
            <textarea
              id={`banderola-contenido-${banderola.numero}`}
              className={styles.entrada}
              rows={3}
              value={contenido}
              onChange={(evento) => setContenido(evento.target.value)}
            />
          </div>
          <div className={styles.campo}>
            <label htmlFor={`banderola-referencia-${banderola.numero}`}>
              {banderola.tieneReferencia ? "Reemplazar imagen de referencia del cliente" : "Imagen de referencia del cliente"}
            </label>
            <input
              id={`banderola-referencia-${banderola.numero}`}
              className={styles.entrada}
              type="file"
              accept={TIPOS_REFERENCIA.join(",")}
              onChange={(evento) => setReferencia(evento.target.files?.[0] ?? null)}
            />
            <span className={styles.nota}>PNG, JPG o WEBP de hasta 3 MB.</span>
          </div>
          <div className={styles.acciones}>
            <button type="submit" className={styles.boton} disabled={pendiente}>
              {pendiente ? "Guardando..." : "Guardar banderola"}
            </button>
            {banderola.tieneReferencia && puedeVerReferencia && (
              <button type="button" className={styles.botonSecundario} disabled={pendiente} onClick={verReferencia}>
                Ver referencia
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <p className={styles.contenido}>{banderola.contenido ?? "Sin contenido registrado."}</p>
          {banderola.tieneReferencia && puedeVerReferencia && (
            <div className={styles.acciones}>
              <button type="button" className={styles.botonSecundario} disabled={pendiente} onClick={verReferencia}>
                Ver referencia
              </button>
            </div>
          )}
          {!banderola.tieneReferencia && <span className={styles.nota}>Recepción todavía no subió la referencia del cliente.</span>}
          {bloqueo && puedeEditar && <span className={styles.nota}>{bloqueo}</span>}
        </>
      )}

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {guardado && (
        <div className={styles.exito} role="status">
          Banderola guardada.
        </div>
      )}
    </article>
  );
}
