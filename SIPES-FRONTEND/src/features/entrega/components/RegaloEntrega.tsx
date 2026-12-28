"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Gift } from "lucide-react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionRegistrarEntregaRegalo } from "../actions/entrega.actions";
import type { EntregaRegalo } from "../api/entrega.api";
import type { MensajeEntrega } from "./tiposEntrega";
import styles from "./entrega.module.css";

interface RegaloEntregaProps {
  pedidoId: string;
  regalo: EntregaRegalo;
  puedeEditar: boolean;
}

type Tipo = EntregaRegalo["acordados"][number]["tipo"];

const CAMPO_POR_TIPO = {
  CAMISETA: "camisetasEntregadas",
  CINTA_CAPITAN: "cintasEntregadas",
  BANDEROLA: "banderolasEntregadas",
} as const;

function acordadoDe(regalo: EntregaRegalo, tipo: Tipo): number {
  return regalo.acordados.find((acordado) => acordado.tipo === tipo)?.cantidad ?? 0;
}

function enteroValido(texto: string): number | null {
  if (texto.trim() === "") return null;
  const valor = Number(texto);
  return Number.isInteger(valor) && valor >= 0 ? valor : null;
}

export function RegaloEntrega({ pedidoId, regalo, puedeEditar }: RegaloEntregaProps) {
  const router = useRouter();
  const { entregado } = regalo;
  const [cantidades, setCantidades] = useState<Record<Tipo, string>>({
    CAMISETA: String(entregado?.camisetasEntregadas ?? acordadoDe(regalo, "CAMISETA")),
    CINTA_CAPITAN: String(entregado?.cintasEntregadas ?? acordadoDe(regalo, "CINTA_CAPITAN")),
    BANDEROLA: String(entregado?.banderolasEntregadas ?? acordadoDe(regalo, "BANDEROLA")),
  });
  const [observaciones, setObservaciones] = useState(entregado?.observaciones ?? "");
  const [mensaje, setMensaje] = useState<MensajeEntrega | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    setMensaje(null);
    const camisetas = enteroValido(cantidades.CAMISETA);
    const cintas = enteroValido(cantidades.CINTA_CAPITAN);
    const banderolas = enteroValido(cantidades.BANDEROLA);
    if (camisetas === null || cintas === null || banderolas === null) {
      setMensaje({ texto: "Indica números enteros, 0 o más, en cada regalo.", error: true });
      return;
    }
    if (camisetas > acordadoDe(regalo, "CAMISETA") || cintas > acordadoDe(regalo, "CINTA_CAPITAN") || banderolas > acordadoDe(regalo, "BANDEROLA")) {
      setMensaje({ texto: "No puedes entregar más de lo acordado.", error: true });
      return;
    }
    iniciar(async () => {
      const resultado = await actionRegistrarEntregaRegalo(pedidoId, {
        camisetasEntregadas: camisetas,
        cintasEntregadas: cintas,
        banderolasEntregadas: banderolas,
        observaciones,
      });
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        setMensaje({ texto: resultado.error ?? "No se pudo registrar la entrega del regalo.", error: true });
        return;
      }
      setMensaje({ texto: "Entrega del regalo registrada correctamente.", error: false });
      router.refresh();
    });
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <h2>Regalo</h2>
          <p>Estos son los regalos acordados para este pedido.</p>
        </div>
        <Gift size={21} aria-hidden="true" />
      </div>

      <ul className={styles.listaRegalos}>
        {regalo.acordados.map((acordado) => (
          <li key={acordado.tipo}>
            <span>{acordado.nombre}</span>
            <strong>{acordado.cantidad}</strong>
          </li>
        ))}
      </ul>

      <p className={regalo.pendiente ? styles.regaloPendiente : styles.regaloRegistrado}>
        {regalo.pendiente ? "Falta registrar qué salió del regalo." : "Entrega del regalo registrada."}
      </p>

      {puedeEditar ? (
        <form className={styles.form} onSubmit={guardar}>
          {regalo.acordados.map((acordado) => (
            <label key={acordado.tipo}>
              {acordado.nombre} entregados (acordados: {acordado.cantidad})
              <input
                type="number"
                min={0}
                max={acordado.cantidad}
                step={1}
                value={cantidades[acordado.tipo]}
                onChange={(e) => setCantidades((actual) => ({ ...actual, [acordado.tipo]: e.target.value }))}
              />
            </label>
          ))}
          <label className={styles.regaloObservaciones}>
            Observaciones (obligatorias si algo no salió)
            <textarea rows={2} maxLength={500} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          </label>
          {mensaje && (
            <p className={mensaje.error ? styles.mensajeEnvioError : styles.mensajeEnvioExito} role={mensaje.error ? "alert" : "status"}>
              {mensaje.texto}
            </p>
          )}
          <button type="submit" className={styles.primary} disabled={pendiente}>
            {pendiente ? "Guardando..." : entregado ? "Corregir entrega del regalo" : "Registrar entrega del regalo"}
          </button>
        </form>
      ) : (
        entregado && (
          <dl className={styles.summary}>
            {regalo.acordados.map((acordado) => (
              <div key={acordado.tipo}>
                <dt>{acordado.nombre}</dt>
                <dd>{entregado[CAMPO_POR_TIPO[acordado.tipo]]}</dd>
              </div>
            ))}
            {entregado.observaciones && (
              <div>
                <dt>Observaciones</dt>
                <dd>{entregado.observaciones}</dd>
              </div>
            )}
          </dl>
        )
      )}
    </section>
  );
}
