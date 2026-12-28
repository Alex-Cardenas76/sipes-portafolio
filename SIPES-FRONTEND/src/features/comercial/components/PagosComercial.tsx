"use client";

import { CampoFecha } from "@/components/ui/CampoFecha";
import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { actionAnularPago, actionObtenerComprobantePago, actionRegistrarPago } from "../actions/comercial.actions";
import type { Pago, RegistrarPago, ResumenComercial } from "../api/comercial.api";
import { useAccionComercial } from "../hooks/useAccionComercial";
import { avanceDelPago, dineroACentavos, montoNoSuperaSaldo, montoValido } from "../utils/dinero";
import styles from "./comercial.module.css";

const LIMITE_COMPROBANTE_BYTES = 10 * 1024 * 1024;
const TIPOS_COMPROBANTE = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
const MEDIOS: Array<{ valor: RegistrarPago["medio"]; etiqueta: string }> = [
  { valor: "EFECTIVO", etiqueta: "Efectivo" },
  { valor: "TRANSFERENCIA", etiqueta: "Transferencia" },
  { valor: "YAPE", etiqueta: "Yape" },
  { valor: "PLIN", etiqueta: "Plin" },
  { valor: "TARJETA", etiqueta: "Tarjeta" },
  { valor: "OTRO", etiqueta: "Otro" },
];

function fechaPagoLima(valor: string) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "—";
  const partes = new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const obtener = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${obtener("day")}/${obtener("month")}/${obtener("year")} ${obtener("hour")}:${obtener("minute")}:${obtener("second")}`;
}

interface PagosComercialProps {
  pedidoId: string;
  pagos: Pago[];
  resumen: ResumenComercial | null;
  bloqueado: boolean;
}

function estadoDelPago(pago: Pago) {
  if (pago.anulado) return { texto: "Anulado", clase: styles.rowAnulado };
  if (pago.anulaAPagoId) return { texto: "Contrapartida", clase: styles.rowContrapartida };
  return { texto: "Registrado", clase: "" };
}

function porcentajeDelAdelanto(pagado: string, requerido: string | undefined) {
  const pagadoCentavos = dineroACentavos(pagado);
  const requeridoCentavos = requerido ? dineroACentavos(requerido) : null;
  if (pagadoCentavos === null || !requeridoCentavos || requeridoCentavos <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((pagadoCentavos / requeridoCentavos) * 100)));
}

export function PagosComercial({ pedidoId, pagos, resumen, bloqueado }: PagosComercialProps) {
  const { error, pendiente, ejecutar, abrirArchivo, mostrarError } = useAccionComercial();
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<RegistrarPago["medio"]>("EFECTIVO");
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [fechaPago, setFechaPago] = useState("");
  const [cambiarFecha, setCambiarFecha] = useState(false);
  const [soltando, setSoltando] = useState(false);
  const [notas, setNotas] = useState("");
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [pagoAnulandoId, setPagoAnulandoId] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [resumenActualizado, setResumenActualizado] = useState<ResumenComercial | undefined>();
  const resumenActual = resumenActualizado ?? resumen;

  const confirmacionActiva = resumenActual?.confirmacionActiva ?? null;
  const saldoCentavos = resumenActual?.saldo == null ? null : dineroACentavos(resumenActual.saldo);
  const pedidoPagado = saldoCentavos === 0;
  const puedeRegistrar = !bloqueado && confirmacionActiva?.estado === "FIRMADA" && !pedidoPagado;
  const exigido = resumenActual?.adelantoRequerido ?? confirmacionActiva?.adelantoExigido;
  const porcentaje = porcentajeDelAdelanto(resumenActual?.pagado ?? "0.00", exigido);
  const avanceEnVivo = confirmacionActiva
    ? avanceDelPago(
        resumenActual?.pagado ?? "0.00",
        montoValido(monto) ? monto : "0",
        confirmacionActiva.subtotal,
        exigido ?? confirmacionActiva.adelantoExigido,
      )
    : null;

  function limpiarFormulario() {
    setFormularioAbierto(false);
    setMonto("");
    setMedio("EFECTIVO");
    setNumeroOperacion("");
    setFechaPago("");
    setCambiarFecha(false);
    setNotas("");
    setComprobante(null);
  }

  function registrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!montoValido(monto)) {
      mostrarError("Ingresa un monto mayor a cero con hasta dos decimales.");
      return;
    }
    if (resumenActual?.saldo != null && !montoNoSuperaSaldo(monto, resumenActual.saldo)) {
      mostrarError(`El monto supera el saldo pendiente de S/ ${resumenActual.saldo}.`);
      return;
    }
    if (comprobante) {
      if (!TIPOS_COMPROBANTE.includes(comprobante.type)) {
        mostrarError("El comprobante debe ser PDF, PNG, JPG o WEBP.");
        return;
      }
      if (comprobante.size > LIMITE_COMPROBANTE_BYTES) {
        mostrarError("El comprobante supera el límite de 10 MB.");
        return;
      }
    }

    const montoNormalizado = (dineroACentavos(monto) ?? 0) / 100;
    const fechaIso = cambiarFecha && fechaPago ? new Date(fechaPago).toISOString() : undefined;
    const operacion = medio === "EFECTIVO" ? "" : numeroOperacion.trim();
    const nota = notas.trim();

    if (comprobante) {
      const datos = new FormData();
      datos.set("monto", String(montoNormalizado));
      datos.set("medio", medio);
      if (operacion) datos.set("numeroOperacion", operacion);
      if (fechaIso) datos.set("fechaPago", fechaIso);
      if (nota) datos.set("notas", nota);
      datos.set("comprobante", comprobante);
      ejecutar(
        () => actionRegistrarPago(pedidoId, datos),
        (resultado) => {
          if (resultado) setResumenActualizado(resultado.resumen);
          limpiarFormulario();
        },
      );
      return;
    }

    const datos: RegistrarPago = {
      monto: montoNormalizado,
      medio,
      ...(operacion ? { numeroOperacion: operacion } : {}),
      ...(fechaIso ? { fechaPago: fechaIso } : {}),
      ...(nota ? { notas: nota } : {}),
    };
    ejecutar(
      () => actionRegistrarPago(pedidoId, datos),
      (resultado) => {
        if (resultado) setResumenActualizado(resultado.resumen);
        limpiarFormulario();
      },
    );
  }

  function anular(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const texto = motivo.trim();
    if (!pagoAnulandoId) return;
    if (texto.length < 5) {
      mostrarError("Escribe un motivo de al menos 5 caracteres.");
      return;
    }
    ejecutar(
      () => actionAnularPago(pedidoId, pagoAnulandoId, { motivo: texto }),
      (resultado) => {
        if (resultado) setResumenActualizado(resultado.resumen);
        setPagoAnulandoId(null);
        setMotivo("");
      },
    );
  }

  return (
    <section className={`${styles.section} ${styles.panelSeccion} ${styles.panelPagos}`}>
      <h2 className={styles.sectionTitle}>Pagos</h2>

      <div className={styles.card}>
        <span className={styles.label}>Adelanto requerido</span>
        <span className={styles.value}>
          S/ {resumenActual?.pagado ?? "0.00"} de S/ {exigido ?? "—"}
        </span>
        <progress className={styles.progress} value={porcentaje} max={100} aria-label="Avance del adelanto" />
        <span className={styles.hint}>
          Saldo pendiente: {resumenActual?.saldo == null ? "—" : `S/ ${resumenActual.saldo}`} ·{" "}
          {resumenActual?.adelantoCompleto
            ? "Adelanto completo"
            : `Adelanto pendiente${resumenActual?.adelantoPendiente ? `: S/ ${resumenActual.adelantoPendiente}` : ""}`}
        </span>
      </div>

      {resumenActual?.excedente && dineroACentavos(resumenActual.excedente) !== 0 && (
        <div className={styles.warning} role="status">
          Lo pagado supera el total del pedido por S/ {resumenActual.excedente}. Los pagos se conservan; Administración debe resolver la
          diferencia manualmente.
        </div>
      )}

      {error && !formularioAbierto && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {puedeRegistrar && !formularioAbierto && (
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={() => setFormularioAbierto(true)}>
            Registrar pago
          </button>
        </div>
      )}
      {!bloqueado && confirmacionActiva?.estado !== "FIRMADA" && (
        <p className={styles.avisoPagos}>Para registrar pagos primero debe existir una confirmación aceptada.</p>
      )}
      {!bloqueado && pedidoPagado && <p className={styles.avisoPagos}>El pedido ya está pagado por completo.</p>}

      {formularioAbierto &&
        createPortal(
          <div className={styles.modalFirmaFondo}>
            <div
              className={`${styles.modalFirma} ${styles.modalPago}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-registrar-pago"
              onClick={(evento) => evento.stopPropagation()}
            >
              <h2 id="titulo-registrar-pago" className={styles.sectionTitle}>
                Registrar pago
              </h2>

              {avanceEnVivo && confirmacionActiva && (
                <div className={styles.franjaAvance} role="status">
                  <div className={styles.franjaAvanceTexto}>
                    <strong>Pagado {avanceEnVivo.porcentaje}%</strong>
                    <span>Adelanto requerido S/ {exigido}</span>
                    <span className={avanceEnVivo.cubierto ? styles.avanceCubierto : styles.avancePendiente}>
                      {avanceEnVivo.cubierto ? "Adelanto cubierto" : `Falta S/ ${avanceEnVivo.faltante}`}
                    </span>
                  </div>
                  <progress
                    className={styles.progress}
                    value={Math.min(avanceEnVivo.porcentaje, 100)}
                    max={100}
                    aria-label="Avance del pago"
                  />
                </div>
              )}

              {error && (
                <div className={styles.error} role="alert">
                  {error}
                </div>
              )}

              <form className={styles.modalFirmaForm} onSubmit={registrar}>
                <div className={styles.field}>
                  <label htmlFor="pago-monto">Monto (S/)</label>
                  <input
                    id="pago-monto"
                    className={styles.input}
                    inputMode="decimal"
                    autoComplete="off"
                    value={monto}
                    onChange={(evento) => setMonto(evento.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <span className={styles.etiquetaCampo} id="pago-medio-etiqueta">
                    Medio de pago
                  </span>
                  <div className={styles.chipsMedio} role="radiogroup" aria-labelledby="pago-medio-etiqueta">
                    {MEDIOS.map((opcion) => (
                      <button
                        key={opcion.valor}
                        type="button"
                        role="radio"
                        aria-checked={medio === opcion.valor}
                        className={`${styles.chipMedio} ${medio === opcion.valor ? styles.chipMedioActivo : ""}`}
                        onClick={() => setMedio(opcion.valor)}
                      >
                        {opcion.etiqueta}
                      </button>
                    ))}
                  </div>
                </div>

                {medio !== "EFECTIVO" && (
                  <div className={styles.field}>
                    <label htmlFor="pago-operacion">Número de operación</label>
                    <input
                      id="pago-operacion"
                      className={styles.input}
                      autoComplete="off"
                      value={numeroOperacion}
                      onChange={(evento) => setNumeroOperacion(evento.target.value)}
                    />
                  </div>
                )}

                <div className={styles.field}>
                  <span className={styles.etiquetaCampo}>Fecha del pago</span>
                  {cambiarFecha ? (
                    <div className={styles.fechaFila}>
                      <CampoFecha
                        id="pago-fecha"
                        aria-label="Fecha del pago"
                        className={styles.input}
                        type="datetime-local"
                        value={fechaPago}
                        onChange={(evento) => setFechaPago(evento.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.enlaceBoton}
                        onClick={() => {
                          setCambiarFecha(false);
                          setFechaPago("");
                        }}
                      >
                        Usar ahora
                      </button>
                    </div>
                  ) : (
                    <div className={styles.fechaFila}>
                      <span className={styles.fechaAhora}>Ahora</span>
                      <button type="button" className={styles.enlaceBoton} onClick={() => setCambiarFecha(true)}>
                        Cambiar fecha
                      </button>
                    </div>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="pago-notas">Notas</label>
                  <textarea
                    id="pago-notas"
                    className={styles.input}
                    rows={2}
                    value={notas}
                    onChange={(evento) => setNotas(evento.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <span className={styles.etiquetaCampo}>Comprobante (opcional, máximo 10 MB)</span>
                  <label
                    htmlFor="pago-comprobante"
                    className={`${styles.zonaComprobante} ${soltando ? styles.zonaComprobanteActiva : ""}`}
                    onDragOver={(evento) => {
                      evento.preventDefault();
                      setSoltando(true);
                    }}
                    onDragLeave={() => setSoltando(false)}
                    onDrop={(evento) => {
                      evento.preventDefault();
                      setSoltando(false);
                      setComprobante(evento.dataTransfer.files?.[0] ?? null);
                    }}
                  >
                    <span>{comprobante ? comprobante.name : "Suelta el archivo aquí o haz clic para elegirlo"}</span>
                    {comprobante && (
                      <button type="button" className={styles.enlaceBoton} onClick={() => setComprobante(null)}>
                        Quitar
                      </button>
                    )}
                    <input
                      id="pago-comprobante"
                      className={styles.entradaOculta}
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      onChange={(evento) => setComprobante(evento.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>

                <div className={styles.actions}>
                  <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={limpiarFormulario}>
                    Cancelar
                  </button>
                  <button type="submit" className={styles.button} disabled={pendiente}>
                    {pendiente ? "Registrando..." : "Guardar pago"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {pagoAnulandoId && (
        <form className={styles.form} onSubmit={anular}>
          <div className={styles.field}>
            <label htmlFor="pago-motivo">Motivo de la anulación</label>
            <textarea
              id="pago-motivo"
              className={styles.input}
              rows={2}
              value={motivo}
              onChange={(evento) => setMotivo(evento.target.value)}
            />
          </div>
          <div className={styles.actions}>
            <button type="submit" className={styles.dangerButton} disabled={pendiente}>
              {pendiente ? "Anulando..." : "Anular pago"}
            </button>
            <button
              type="button"
              className={styles.buttonSecondary}
              disabled={pendiente}
              onClick={() => {
                setPagoAnulandoId(null);
                setMotivo("");
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className={styles.tableWrap}>
        {pagos.length === 0 ? (
          <div className={styles.pagosVacios}>
            <strong>No hay pagos registrados</strong>
            <p>
              {puedeRegistrar
                ? "Registra el primer pago para comenzar."
                : "Para registrar un pago primero debe existir una confirmación aceptada."}
            </p>
          </div>
        ) : (
          <table className={`${styles.table} ${styles.tablaApilable}`}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Medio</th>
                <th>Operación</th>
                <th>Monto</th>
                <th>Estado</th>
                <th>Registrado por</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...pagos]
                .sort((a, b) => new Date(a.fechaPago).getTime() - new Date(b.fechaPago).getTime())
                .map((pago) => {
                  const estado = estadoDelPago(pago);
                  const puedeAnular = !bloqueado && !pago.anulado && !pago.anulaAPagoId;
                  return (
                    <tr key={pago.id} className={estado.clase}>
                      <td data-label="Fecha">{fechaPagoLima(pago.fechaPago)}</td>
                      <td data-label="Medio">{pago.medio}</td>
                      <td data-label="Operación">{pago.numeroOperacion ?? "—"}</td>
                      <td data-label="Monto">S/ {pago.monto}</td>
                      <td data-label="Estado">
                        {estado.texto}
                        {pago.motivoAnulacion ? ` · ${pago.motivoAnulacion}` : ""}
                      </td>
                      <td data-label="Registrado por">{pago.registradoPorNombre}</td>
                      <td>
                        <div className={styles.actions}>
                          {pago.tieneComprobante && (
                            <button
                              type="button"
                              className={styles.buttonSecondary}
                              disabled={pendiente}
                              onClick={() => abrirArchivo(() => actionObtenerComprobantePago(pedidoId, pago.id))}
                            >
                              Comprobante
                            </button>
                          )}
                          {puedeAnular && (
                            <button
                              type="button"
                              className={styles.dangerButton}
                              disabled={pendiente}
                              onClick={() => {
                                mostrarError(null);
                                setMotivo("");
                                setPagoAnulandoId(pago.id);
                              }}
                            >
                              Anular
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
