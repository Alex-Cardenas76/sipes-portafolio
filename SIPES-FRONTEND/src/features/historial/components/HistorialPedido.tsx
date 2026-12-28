"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Bloque, ComparacionVersiones, HistorialInicial, SolicitudCambio } from "../types/historial";
import { actionAcusarVersion, actionAtenderSolicitud, actionCompararVersiones, actionCrearSolicitud } from "../actions/historial.actions";
import type { RolUsuario } from "@/lib/auth/roles";
import { puede } from "@/lib/auth/permisos";
import { Select } from "@/components/ui/Select/Select";
import { RegistrosPorDia } from "./RegistrosPorDia";
import styles from "./historial.module.css";

const BLOQUES: Array<{ tipo: Bloque["tipo"]; nombre: string }> = [
  { tipo: "DISENO", nombre: "Diseño" },
  { tipo: "LISTA", nombre: "Lista de prendas" },
  { tipo: "COMERCIAL", nombre: "Comercial" },
];

const fecha = (value: string | null | undefined) => (value ? new Date(value).toLocaleString("es-PE") : "No registrado");

function valor(value: unknown) {
  if (value === null || value === undefined || value === "") return "Vacío";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function HistorialPedido({
  pedidoId,
  inicial,
  userRole,
}: {
  pedidoId: string;
  inicial: HistorialInicial;
  userRole?: RolUsuario | null;
}) {
  const [tab, setTab] = useState<"bloques" | "comparar" | "acuses" | "solicitudes" | "registros">("bloques");
  const bloques = inicial.bloques;
  const pendientes = inicial.pendientes;
  const [solicitudes, setSolicitudes] = useState(inicial.solicitudes);
  const [comparacion, setComparacion] = useState<ComparacionVersiones | null>(null);
  const [error, setError] = useState<string | null>(inicial.errores[0] ?? null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const comparar = (form: FormData) => {
    const tipo = String(form.get("tipo")) as Bloque["tipo"];
    const desde = Number(form.get("desde"));
    const hasta = Number(form.get("hasta"));
    setError(null);
    startTransition(async () => {
      const result = await actionCompararVersiones(pedidoId, tipo, desde, hasta);
      if (result.ok) setComparacion(result.data);
      else setError(result.error);
    });
  };

  const acusar = (versionId: string, area?: "DISENO" | "PRODUCCION") => {
    setError(null);
    startTransition(async () => {
      const result = await actionAcusarVersion(pedidoId, versionId, area);
      if (result.ok) router.refresh();
      else setError(result.error);
    });
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Historial del pedido</h1>
          <p>Versiones, acuses, solicitudes y registro de cambios.</p>
        </div>
      </header>

      <nav className={styles.tabs} aria-label="Secciones del historial">
        {(
          [
            ["bloques", "Bloques y versiones"],
            ["comparar", "Comparar versiones"],
            ["acuses", `Acuses${pendientes?.totalPendientes ? ` (${pendientes.totalPendientes})` : ""}`],
            ["solicitudes", "Solicitudes de cambio"],
            ["registros", "Registro de cambios"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? styles.activeTab : ""} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {inicial.errores.length > 1 && <div className={styles.warning}>{inicial.errores.slice(1).join(" · ")}</div>}

      {tab === "bloques" && (
        <section className={styles.grid}>
          {BLOQUES.map(({ tipo, nombre }) => {
            const bloque = bloques.find((item) => item.tipo === tipo);
            return (
              <article className={styles.card} key={tipo}>
                <div className={styles.cardTitle}>
                  <h2>{nombre}</h2>
                  <span
                    className={`${styles.badge} ${bloque?.estado === "CERRADO" ? styles.badgeCerrado : bloque?.estado === "ABIERTO" ? styles.badgeAbierto : ""}`}
                  >
                    {bloque?.estado ?? "Sin datos"}
                  </span>
                </div>
                {bloque ? (
                  <>
                    <dl className={styles.details}>
                      <div>
                        <dt>Cierre</dt>
                        <dd>{fecha(bloque.cerradoEn)}</dd>
                      </div>
                      <div>
                        <dt>Canal</dt>
                        <dd>{bloque.canalCierre ?? "No registrado"}</dd>
                      </div>
                      <div>
                        <dt>Cerrado por</dt>
                        <dd>{bloque.cerradoPor?.nombre ?? "Cliente o sistema"}</dd>
                      </div>
                      <div>
                        <dt>Reapertura</dt>
                        <dd>{fecha(bloque.reabiertoEn)}</dd>
                      </div>
                    </dl>
                    {bloque.motivoReapertura && <p className={styles.note}>Motivo: {bloque.motivoReapertura}</p>}
                    <h3>Versiones recientes</h3>
                    <div className={styles.versionList}>
                      {bloque.versiones.length === 0 && <p className={styles.vacio}>Sin versiones todavía.</p>}
                      {bloque.versiones.map((version) => (
                        <div className={styles.version} key={version.id}>
                          <strong>Versión {version.numero}</strong>
                          <span>
                            {fecha(version.cerradoEn)} · {version.canalCierre}
                          </span>
                          <span>
                            {version.acuses.length
                              ? version.acuses.map((acuse) => `${acuse.area}: ${fecha(acuse.acusadoEn)}`).join(" · ")
                              : "Sin acuses"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>No hay información del bloque.</p>
                )}
              </article>
            );
          })}
        </section>
      )}

      {tab === "comparar" && (
        <section className={styles.card}>
          <h2>Comparar versiones</h2>
          <form className={styles.form} action={comparar}>
            <label>
              Bloque
              <Select name="tipo" defaultValue="LISTA">
                {BLOQUES.map((item) => (
                  <option key={item.tipo} value={item.tipo}>
                    {item.nombre}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              Desde
              <input name="desde" type="number" min="1" required />
            </label>
            <label>
              Hasta
              <input name="hasta" type="number" min="1" required />
            </label>
            <button type="submit" disabled={isPending}>
              Comparar
            </button>
          </form>
          {comparacion && (
            <div className={styles.comparison}>
              <p>
                Versión {comparacion.desde} → {comparacion.hasta}
              </p>
              <h3>Agregados ({comparacion.agregados.length})</h3>
              <ul>
                {comparacion.agregados.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <h3>Eliminados ({comparacion.eliminados.length})</h3>
              <ul>
                {comparacion.eliminados.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <h3>Modificados ({comparacion.modificados.length})</h3>
              <ul>
                {comparacion.modificados.map((item) => (
                  <li key={item.ruta}>
                    <strong>{item.ruta}</strong>: {valor(item.antes)} → {valor(item.despues)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {tab === "acuses" && (
        <section className={styles.stack}>
          {!pendientes?.versiones.length && <div className={styles.card}>No hay versiones pendientes de acuse.</div>}
          {pendientes?.versiones.map((version) => (
            <article className={styles.card} key={version.id}>
              <div className={styles.cardTitle}>
                <h2>
                  {version.tipoBloque} · versión {version.numero}
                </h2>
                <span>{fecha(version.cerradoEn)}</span>
              </div>
              {version.motivoReapertura && <p className={styles.note}>Motivo de reapertura: {version.motivoReapertura}</p>}
              <p>Áreas pendientes: {version.areasPendientes.join(", ")}</p>
              <div className={styles.actions}>
                {version.areasPendientes
                  .filter(
                    (area) =>
                      userRole === "ADMINISTRADOR" ||
                      (userRole === "DISENO" && area === "DISENO") ||
                      (userRole === "OPERARIO_PRODUCCION" && area === "PRODUCCION"),
                  )
                  .map((area) => (
                    <button
                      key={area}
                      type="button"
                      disabled={isPending}
                      onClick={() => acusar(version.id, userRole === "ADMINISTRADOR" ? area : undefined)}
                    >{`Acusar ${area}`}</button>
                  ))}
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === "solicitudes" && (
        <Solicitudes
          pedidoId={pedidoId}
          solicitudes={solicitudes}
          onChange={setSolicitudes}
          onError={setError}
          puedeCrear={puede(userRole, "solicitud.crear")}
        />
      )}
      {tab === "registros" && <RegistrosPorDia registros={inicial.registros} mensajeVacio="No hay registros de cambios para este pedido." />}
    </main>
  );
}

function Solicitudes({
  pedidoId,
  solicitudes,
  onChange,
  onError,
  puedeCrear,
}: {
  pedidoId: string;
  solicitudes: SolicitudCambio[];
  onChange: (items: SolicitudCambio[]) => void;
  onError: (message: string | null) => void;
  puedeCrear: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [descripcion, setDescripcion] = useState("");
  const [solicitante, setSolicitante] = useState("");
  const [prendaId, setPrendaId] = useState("");
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await actionCrearSolicitud(pedidoId, { descripcion, solicitanteNombre: solicitante, prendaId });
      if (result.ok) {
        onChange([result.data as SolicitudCambio, ...solicitudes]);
        setDescripcion("");
        setSolicitante("");
        setPrendaId("");
        onError(null);
      } else onError(result.error);
    });
  };
  return (
    <section className={styles.stack}>
      {puedeCrear && (
        <form className={styles.card} onSubmit={submit}>
          <h2>Registrar solicitud</h2>
          <div className={styles.form}>
            <label>
              Solicitante
              <input value={solicitante} onChange={(event) => setSolicitante(event.target.value)} required />
            </label>
            <label>
              Prenda (opcional)
              <input value={prendaId} onChange={(event) => setPrendaId(event.target.value)} />
            </label>
            <label className={styles.wide}>
              Descripción
              <textarea value={descripcion} onChange={(event) => setDescripcion(event.target.value)} required />
            </label>
            <button type="submit" disabled={isPending}>
              Registrar
            </button>
          </div>
        </form>
      )}
      {solicitudes.map((solicitud) => (
        <article className={styles.card} key={solicitud.id}>
          <div className={styles.cardTitle}>
            <h2>{solicitud.descripcion}</h2>
            <span className={styles.badge}>{solicitud.estado}</span>
          </div>
          <p>
            Solicitó: {solicitud.solicitanteNombre} · Registró: {solicitud.registradoPorNombre} · {fecha(solicitud.creadoEn)}
          </p>
          {solicitud.prenda && <p>Prenda: {solicitud.prenda.nombreEnPrenda ?? solicitud.prenda.numero ?? solicitud.prenda.id}</p>}
          {solicitud.estado === "ABIERTA" && (
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  const result = await actionAtenderSolicitud(pedidoId, solicitud.id);
                  if (result.ok) onChange(solicitudes.map((item) => (item.id === solicitud.id ? (result.data as SolicitudCambio) : item)));
                  else onError(result.error);
                })
              }
            >
              Marcar como atendida
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
