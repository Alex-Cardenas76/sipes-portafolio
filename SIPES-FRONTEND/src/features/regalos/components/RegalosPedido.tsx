"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Gift } from "lucide-react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionDefinirRegalos } from "../actions/regalos.actions";
import type { RegalosPedido as RegalosPedidoDatos, TipoRegalo } from "../api/regalos.api";
import { TIPOS_REGALO } from "../utils/regalos";
import styles from "./regalos.module.css";

interface RegalosPedidoProps {
  pedidoId: string;
  regalos: RegalosPedidoDatos;
  listaCerrada: boolean;
  puedeEditar: boolean;
}

type Cantidades = Record<TipoRegalo, string>;
type Observaciones = Record<TipoRegalo, string>;

function cantidadesIniciales(regalos: RegalosPedidoDatos): Cantidades {
  const base: Cantidades = { CAMISETA: "0", CINTA_CAPITAN: "0", BANDEROLA: "0" };
  for (const regalo of regalos.acordados) base[regalo.tipo] = String(regalo.cantidad);
  return base;
}

function observacionesIniciales(regalos: RegalosPedidoDatos): Observaciones {
  const base: Observaciones = { CAMISETA: "", CINTA_CAPITAN: "", BANDEROLA: "" };
  for (const regalo of regalos.acordados) base[regalo.tipo] = regalo.observaciones ?? "";
  return base;
}

export function RegalosPedido({ pedidoId, regalos, listaCerrada, puedeEditar }: RegalosPedidoProps) {
  const router = useRouter();
  const [cantidades, setCantidades] = useState<Cantidades>(() => cantidadesIniciales(regalos));
  const [observaciones, setObservaciones] = useState<Observaciones>(() => observacionesIniciales(regalos));
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, iniciarTransicion] = useTransition();

  const total = TIPOS_REGALO.reduce((suma, { tipo }) => suma + (Number(cantidades[tipo]) || 0), 0);
  const excede = total > regalos.maximo;

  function cambiar(tipo: TipoRegalo, valor: string) {
    setGuardado(false);
    setCantidades((actual) => ({ ...actual, [tipo]: valor.replace(/\D/g, "") }));
  }

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    setGuardado(false);
    if (excede) {
      setError(`Se pueden acordar como máximo ${regalos.maximo} regalos para ${regalos.productosDeVenta} productos de venta.`);
      return;
    }
    const lista = TIPOS_REGALO.flatMap(({ tipo }) => {
      const cantidad = Number(cantidades[tipo]) || 0;
      if (cantidad < 1) return [];
      const nota = observaciones[tipo].trim();
      return [{ tipo, cantidad, ...(nota ? { observaciones: nota } : {}) }];
    });
    iniciarTransicion(async () => {
      const resultado = await actionDefinirRegalos(pedidoId, { regalos: lista });
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudieron guardar los regalos acordados.");
        return;
      }
      setGuardado(true);
      router.refresh();
    });
  }

  return (
    <section className={styles.panel}>
      <div className={styles.cabecera}>
        <h2 className={styles.titulo}>Regalos acordados</h2>
        <Gift size={20} aria-hidden="true" />
      </div>
      <p className={styles.ayuda}>
        El pedido empieza sin regalos. Se acuerdan con el cliente, hasta uno por cada 12 productos de venta. La camiseta se registra además como prenda de tipo
        Regalo en la Lista.
      </p>

      <div className={styles.contadores}>
        <div className={styles.contador}>
          <span className={styles.contadorEtiqueta}>Productos de venta</span>
          <span className={styles.contadorValor}>{regalos.productosDeVenta}</span>
        </div>
        <div className={styles.contador}>
          <span className={styles.contadorEtiqueta}>Máximo de regalos</span>
          <span className={styles.contadorValor}>{regalos.maximo}</span>
        </div>
        <div className={styles.contador}>
          <span className={styles.contadorEtiqueta}>Acordados</span>
          <span className={styles.contadorValor}>{regalos.totalAcordado}</span>
        </div>
        <div className={styles.contador}>
          <span className={styles.contadorEtiqueta}>Disponibles</span>
          <span className={styles.contadorValor}>{regalos.disponibles}</span>
        </div>
        <div className={styles.contador}>
          <span className={styles.contadorEtiqueta}>Camisetas registradas</span>
          <span className={styles.contadorValor}>{regalos.camisetasRegistradas}</span>
        </div>
      </div>

      {regalos.incumplimientos.length > 0 && (
        <div className={styles.incumplimiento} role="alert">
          <strong>Hay que corregir antes de cerrar la Lista</strong>
          <ul>
            {regalos.incumplimientos.map((texto) => (
              <li key={texto}>{texto}</li>
            ))}
          </ul>
        </div>
      )}
      {regalos.advertencias.length > 0 && (
        <div className={styles.aviso} role="status">
          <ul>
            {regalos.advertencias.map((texto) => (
              <li key={texto}>{texto}</li>
            ))}
          </ul>
        </div>
      )}

      {puedeEditar ? (
        <form className={styles.filas} onSubmit={guardar}>
          {listaCerrada && (
            <p className={styles.nota}>La Lista está cerrada: la cinta y la banderola se pueden cambiar; la camiseta exige reabrir la Lista.</p>
          )}
          {TIPOS_REGALO.map(({ tipo, nombre }) => (
            <div className={styles.fila} key={tipo}>
              <div className={styles.campo}>
                <span className={styles.contadorValor}>{nombre}</span>
                {tipo === "BANDEROLA" && (
                  <span className={styles.nota}>
                    Mide {regalos.banderolaLargoCm} × {regalos.banderolaAnchoCm} cm
                  </span>
                )}
              </div>
              <div className={styles.campo}>
                <label htmlFor={`regalo-cantidad-${tipo}`}>Cantidad</label>
                <input
                  id={`regalo-cantidad-${tipo}`}
                  className={styles.entrada}
                  inputMode="numeric"
                  value={cantidades[tipo]}
                  disabled={pendiente || (listaCerrada && tipo === "CAMISETA")}
                  onChange={(evento) => cambiar(tipo, evento.target.value)}
                />
              </div>
              <div className={styles.campo}>
                <label htmlFor={`regalo-observaciones-${tipo}`}>Observaciones</label>
                <input
                  id={`regalo-observaciones-${tipo}`}
                  className={styles.entrada}
                  maxLength={300}
                  value={observaciones[tipo]}
                  disabled={pendiente || (listaCerrada && tipo === "CAMISETA")}
                  onChange={(evento) => setObservaciones((actual) => ({ ...actual, [tipo]: evento.target.value }))}
                />
              </div>
            </div>
          ))}
          {excede && (
            <div className={styles.incumplimiento} role="alert">
              Acordaste {total} regalos y el máximo es {regalos.maximo}.
            </div>
          )}
          {error && (
            <div className={styles.incumplimiento} role="alert">
              {error}
            </div>
          )}
          {guardado && (
            <div className={styles.exito} role="status">
              Regalos acordados guardados.
            </div>
          )}
          <div className={styles.acciones}>
            <button type="submit" className={styles.boton} disabled={pendiente || excede}>
              {pendiente ? "Guardando..." : "Guardar regalos"}
            </button>
          </div>
        </form>
      ) : regalos.acordados.length === 0 ? (
        <p className={styles.vacio}>Este pedido no tiene regalos acordados.</p>
      ) : (
        <ul className={styles.lista}>
          {regalos.acordados.map((regalo) => (
            <li key={regalo.tipo}>
              <span>{regalo.nombre}</span>
              <strong>{regalo.cantidad}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
