"use client";

import { useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import type { TallaCatalogo, TipoProductoCatalogo } from "@/lib/catalogos/types";
import {
  actionActualizarPrenda,
  actionCrearParticipante,
  actionCrearPrenda,
} from "../actions/lista-prendas.actions";
import type {
  DisenoRespuesta,
  GrupoRespuesta,
  PrendaEnGrupoRespuesta,
} from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

import { Select } from "@/components/ui/Select/Select";
interface ModalPrendaProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  grupo: GrupoRespuesta;
  participanteId?: string;
  nombrePersona?: string;
  prendaAEditar?: PrendaEnGrupoRespuesta | null;
  tallasDisponibles: TallaCatalogo[];
  tiposProducto: TipoProductoCatalogo[];
  cortes: Array<{ value: string; label: string }>;
  disenos: DisenoRespuesta[];
  onGuardado?: () => void;
}

function ModalPrendaForm({
  onClose,
  pedidoId,
  grupo,
  participanteId,
  nombrePersona,
  prendaAEditar,
  tallasDisponibles,
  tiposProducto,
  cortes,
  disenos,
  onGuardado,
}: Omit<ModalPrendaProps, "isOpen">) {
  const nuevoParticipante = participanteId === undefined;
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [decisionNombre, setDecisionNombre] = useState("");
  const decisionNombreRef = useRef<HTMLSelectElement>(null);
  const idsPermitidos = grupo.productosPermitidosIds ?? [];
  const [productoId, setProductoId] = useState(prendaAEditar?.tipoProductoId ?? (idsPermitidos.length ? "" : grupo.tipoProductoId));
  const [participanteCreadoId, setParticipanteCreadoId] = useState<string>();
  const [corteValorId, setCorteValorId] = useState(prendaAEditar?.corteValorId ?? "");
  const porPrenda = grupo.corteValorId === null;
  const [tallaId, setTallaId] = useState(prendaAEditar?.tallaId ?? "");
  const [tallaShortId, setTallaShortId] = useState(
    prendaAEditar?.tallaShortId ?? "",
  );
  const [numero, setNumero] = useState(prendaAEditar?.numero ?? "");
  const campoNumeroRef = useRef<HTMLInputElement>(null);
  const [errorNumero, setErrorNumero] = useState<string | null>(null);
  const [nombreEnPrenda, setNombreEnPrenda] = useState(
    prendaAEditar?.nombreEnPrenda ?? "",
  );
  const [disenoId, setDisenoId] = useState(
    prendaAEditar?.disenoId ?? "",
  );
  const [genero, setGenero] = useState<
    "HOMBRE" | "MUJER" | "NINO" | "NINA" | "SIN_ESPECIFICAR"
  >(prendaAEditar?.genero ?? "SIN_ESPECIFICAR");
  const [tipoPrenda, setTipoPrenda] = useState<
    "VENTA" | "OBSEQUIO" | "MUESTRA"
  >(prendaAEditar?.tipoPrenda ?? "VENTA");
  const [esArquero, setEsArquero] = useState(
    Boolean(prendaAEditar?.esArquero),
  );
  const [observaciones, setObservaciones] = useState(
    prendaAEditar?.observaciones ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  const productoActual = tiposProducto.find((producto) => producto.id === productoId);
  const llevaShort = (productoActual?.componentes.shorts ??
    (grupo.tipoProductoId === productoId ? grupo.tipoProducto?.cantidadShorts : 0) ?? 0) > 0;
  const tallasProducto = tallasDisponibles.filter((talla) => !talla.tipoProductoId || talla.tipoProductoId === productoId);
  const esEdicion = Boolean(prendaAEditar);
  const cambioProducto = Boolean(prendaAEditar && prendaAEditar.tipoProductoId !== productoId);
  const nombreNormalizado = nombreNuevo.trim().replace(/\s+/g, " ").toLowerCase();
  const coincidencias = nuevoParticipante && !participanteCreadoId && nombreNormalizado
    ? (grupo.participantes ?? []).filter((persona) =>
        persona.nombrePersona.trim().replace(/\s+/g, " ").toLowerCase() === nombreNormalizado,
      )
    : [];
  const participanteExistente = coincidencias.find((persona) => persona.id === decisionNombre);
  const textoGuardar = nuevoParticipante && !participanteCreadoId && !participanteExistente
    ? "Guardar participante y prenda"
    : esEdicion ? "Guardar cambios" : nuevoParticipante ? "Guardar prenda" : "Agregar prenda";
  const disenosCompatibles = disenos.filter((diseno) =>
    diseno.activo && diseno.pedidoId === pedidoId &&
    diseno.tipoJugador === (esArquero ? "ARQUERO" : "JUGADOR") &&
    diseno.productosCompatibles.some((producto) => producto.tipoProductoId === productoId),
  );
  const disenoIncompatible = Boolean(disenoId && !disenosCompatibles.some((diseno) => diseno.id === disenoId));

  const tieneCambios = (nuevoParticipante && nombreNuevo !== "") ||
    cambioProducto ||
    (!esEdicion && idsPermitidos.length > 0 && Boolean(productoId)) ||
    corteValorId !== (prendaAEditar?.corteValorId ?? "") ||
    tallaId !== (prendaAEditar?.tallaId ?? "") ||
    tallaShortId !== (prendaAEditar?.tallaShortId ?? "") ||
    numero !== (prendaAEditar?.numero ?? "") ||
    nombreEnPrenda !== (prendaAEditar?.nombreEnPrenda ?? "") ||
    disenoId !== (prendaAEditar?.disenoId ?? "") ||
    genero !== (prendaAEditar?.genero ?? "SIN_ESPECIFICAR") ||
    tipoPrenda !== (prendaAEditar?.tipoPrenda ?? "VENTA") ||
    esArquero !== Boolean(prendaAEditar?.esArquero) ||
    observaciones !== (prendaAEditar?.observaciones ?? "");

  function solicitarCierre() {
    if (isPending) return;
    if (!tieneCambios || window.confirm("¿Descartar los cambios sin guardar?")) onClose();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    setError(null);
    setErrorNumero(null);
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const soloParticipante = nuevoParticipante && !participanteExistente &&
      submitter?.id === "guardar-solo-participante";
    const nombre = nombreNuevo.trim();
    if (nuevoParticipante && !nombre) {
      setError("El nombre de la persona es obligatorio.");
      return;
    }
    if (coincidencias.length && !participanteExistente && decisionNombre !== "otra-persona") {
      decisionNombreRef.current?.focus();
      return;
    }
    if (!soloParticipante && disenoIncompatible) {
      setError("Selecciona un diseño compatible con el producto y la condición de arquero.");
      return;
    }
    if (!soloParticipante && idsPermitidos.length && !idsPermitidos.includes(productoId)) {
      setError("Elige el producto de la prenda.");
      return;
    }

    const numeroLimpio = numero.trim();
    const numeroNormalizado = numeroLimpio.toUpperCase();
    const requiereNumeroUnico = grupo.politicaNumeracion === "UNICA" &&
      numeroNormalizado !== "" && numeroNormalizado !== "S/N";
    const mostrarNumeroOcupado = (participanteGuardado: boolean) => {
      setErrorNumero(`El número ${numeroLimpio} ya está en uso en este grupo. Elige otro.`);
      if (participanteGuardado) {
        setError("El participante ya se guardó. Corrige el número para guardar su prenda.");
      }
      campoNumeroRef.current?.focus();
      campoNumeroRef.current?.select();
    };
    if (!soloParticipante && requiereNumeroUnico && grupo.participantes?.some((participante) =>
      participante.prendas?.some((prenda) => prenda.id !== prendaAEditar?.id &&
        prenda.numero?.trim().toUpperCase() === numeroNormalizado),
    )) {
      mostrarNumeroOcupado(Boolean(participanteCreadoId));
      return;
    }

    const ficha = {
      tallaId: tallaId || undefined,
      corteValorId: porPrenda && corteValorId ? corteValorId : undefined,
      tallaShortId: llevaShort && tallaShortId ? tallaShortId : undefined,
      numero: numeroLimpio || undefined,
      nombreEnPrenda: nombreEnPrenda.trim() || undefined,
      disenoId: disenoId || undefined,
      genero,
      tipoPrenda,
      esArquero,
      observaciones: observaciones.trim() || undefined,
    };

    startTransition(async () => {
      let destino = participanteId ?? participanteCreadoId ?? participanteExistente?.id;
      if (!destino) {
        const participante = await actionCrearParticipante(pedidoId, grupo.id, { nombrePersona: nombre });
        if (redirigirSiSesionExpirada(participante)) return;
        if (!participante.ok || !participante.data) {
          setError(participante.error ?? "No se pudo crear el participante.");
          return;
        }
        destino = participante.data.id;
        setParticipanteCreadoId(destino);
      }

      if (!soloParticipante) {
        const resultado = prendaAEditar
          ? await actionActualizarPrenda(pedidoId, prendaAEditar.id, {
              ...ficha,
              ...(cambioProducto ? { tipoProductoId: productoId } : {}),
            })
          : await actionCrearPrenda(pedidoId, { ...ficha, participanteId: destino, grupoId: grupo.id, ...(idsPermitidos.length ? { tipoProductoId: productoId } : {}) });
        if (redirigirSiSesionExpirada(resultado)) return;
        if (!resultado.ok) {
          const motivo = resultado.error ?? "No se pudo guardar la prenda.";
          const participanteGuardado = nuevoParticipante && !participanteExistente;
          if (requiereNumeroUnico && motivo === "Número o dato único duplicado en el grupo.") {
            mostrarNumeroOcupado(participanteGuardado);
          } else {
            setError(participanteGuardado ? "El participante ya está registrado. " + motivo + " Puedes volver a intentar guardar su prenda." : motivo);
          }
          if (participanteGuardado) onGuardado?.();
          return;
        }
      }
      onGuardado?.();
      onClose();
    });
  }

  return (
    <div
      className={`${styles.modalContent} ${styles.modalLarge}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={styles.modalHeader}>
        <div>
          <h2 className={styles.modalTitle}>
            {nuevoParticipante ? "Nuevo participante" : esEdicion ? "Editar prenda" : "Agregar prenda"}
          </h2>
          {nuevoParticipante && <span className={styles.subtitle}>Grupo: <strong>{grupo.nombre}</strong></span>}
          {nombrePersona && (
            <span className={styles.subtitle}>
              Participante: <strong>{nombrePersona}</strong> | Grupo:{" "}
              <strong>{grupo.nombre}</strong>
            </span>
          )}
        </div>
        <button
          type="button"
          className={styles.btnIcon}
          onClick={solicitarCierre}
          aria-label="Cerrar modal"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className={styles.modalBody}>
          {error && <div className={styles.errorText} role="alert">{error}</div>}
          {nuevoParticipante && (
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="nombre-nuevo-participante">Nombre de la persona *</label>
              <input
                id="nombre-nuevo-participante"
                className={styles.input}
                type="text"
                value={nombreNuevo}
                onChange={(e) => {
                  setNombreNuevo(e.target.value);
                  setDecisionNombre("");
                }}
                readOnly={Boolean(participanteCreadoId)}
                disabled={isPending}
                required
                autoFocus
              />
              {coincidencias.length > 0 && (
                <div className={styles.nombreCoincidente}>
                  <label htmlFor="decision-nombre-participante" className={styles.label}>
                    Ya existe este nombre en el grupo. ¿A quién corresponde la prenda?
                  </label>
                  <select
                    id="decision-nombre-participante"
                    ref={decisionNombreRef}
                    className={styles.select}
                    value={decisionNombre}
                    onChange={(e) => setDecisionNombre(e.target.value)}
                    disabled={isPending}
                    required
                  >
                    <option value="">Elige cómo continuar</option>
                    {coincidencias.map((persona, indice) => {
                      const dorsales = (persona.prendas ?? []).map((prenda) => prenda.numero).filter(Boolean);
                      return (
                        <option key={persona.id} value={persona.id}>
                          Usar a {persona.nombrePersona}{coincidencias.length > 1 ? ` (${indice + 1})` : ""}
                          {dorsales.length > 0 ? ` · N.º ${dorsales.join(", ")}` : ""}
                        </option>
                      );
                    })}
                    <option value="otra-persona">Crear participante nuevo (es otra persona)</option>
                  </select>
                </div>
              )}
              <h3 className={styles.label}>{participanteExistente ? "Agregar prenda" : "Primera prenda"}</h3>
            </div>
          )}

          <div className={styles.formGrid}>
            {idsPermitidos.length > 0 && (
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="prenda-producto">Producto</label>
                <Select id="prenda-producto" value={productoId} disabled={isPending} onChange={(valor) => {
                  setProductoId(valor);
                  setTallaId("");
                  setTallaShortId("");
                  if (!disenosCompatibles.some((diseno) => diseno.id === disenoId &&
                    diseno.productosCompatibles.some((producto) => producto.tipoProductoId === valor))) {
                    setDisenoId("");
                  }
                }}>
                  <option value="">Elige el producto</option>
                  {tiposProducto.filter((producto) => idsPermitidos.includes(producto.id) && (producto.activo || producto.id === prendaAEditar?.tipoProductoId)).map((producto) => (
                    <option key={producto.id} value={producto.id}>{producto.nombre}</option>
                  ))}
                </Select>
                {cambioProducto && <span className={styles.hintText}>Revisa la talla y el diseño para el nuevo producto.</span>}
              </div>
            )}
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="prenda-diseno">
                Diseño asociado
              </label>
              <Select
                id="prenda-diseno"
                className={styles.select}
                value={disenoId}
                onChange={(valor) => setDisenoId(valor)}
              >
                <option value="">(Sin diseño asignado)</option>
                {disenoIncompatible && <option value={disenoId} disabled>Diseño actual no compatible; selecciona otro</option>}
                {disenosCompatibles.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre} ({d.tipoJugador === "ARQUERO" ? "Arquero" : "Jugador"})
                  </option>
                ))}
              </Select>
              {disenosCompatibles.length === 0 && <span className={styles.hintText}>No hay diseños activos compatibles con el producto de este grupo para {esArquero ? "arquero" : "jugador"}.</span>}
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="prenda-talla">
                Talla de prenda
              </label>
              <Select
                id="prenda-talla"
                className={styles.select}
                value={tallaId}
                onChange={(valor) => setTallaId(valor)}
              >
                <option value="">(Selecciona talla)</option>
                {tallasProducto.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.codigo} - {t.etiqueta}
                  </option>
                ))}
              </Select>
            </div>

            {porPrenda && (
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="prenda-corte">Tipo de corte</label>
                <Select id="prenda-corte" className={styles.select} value={corteValorId} onChange={setCorteValorId}>
                  <option value="">Selecciona el corte</option>
                  {cortes.map((corte) => <option key={corte.value} value={corte.value}>{corte.label}</option>)}
                </Select>
              </div>
            )}

            {llevaShort && (
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="prenda-talla-short">
                  Talla de short
                </label>
                <Select
                  id="prenda-talla-short"
                  className={styles.select}
                  value={tallaShortId}
                  onChange={(valor) => setTallaShortId(valor)}
                >
                  <option value="">(Misma o sin especificar)</option>
                  {tallasProducto.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.codigo} - {t.etiqueta}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="prenda-numero">
                Número
              </label>
              <input
                id="prenda-numero"
                ref={campoNumeroRef}
                className={styles.input}
                aria-invalid={Boolean(errorNumero)}
                aria-describedby={errorNumero ? "prenda-numero-error" : undefined}
                type="text"
                placeholder="Ej. 10"
                value={numero}
                onChange={(e) => {
                  setNumero(e.target.value);
                  if (errorNumero) {
                    setErrorNumero(null);
                    setError(null);
                  }
                }}
              />
              {errorNumero ? (
                <span id="prenda-numero-error" className={styles.errorText} role="alert">{errorNumero}</span>
              ) : grupo.politicaNumeracion === "UNICA" && (
                <span className={styles.hintText}>
                  Política ÚNICA: no se admiten números duplicados.
                </span>
              )}
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="prenda-nombre">
                Nombre en prenda (apodo)
              </label>
              <input
                id="prenda-nombre"
                className={styles.input}
                type="text"
                placeholder="Ej. C. MENDOZA"
                value={nombreEnPrenda}
                onChange={(e) => setNombreEnPrenda(e.target.value)}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="prenda-genero">
                Género
              </label>
              <Select
                id="prenda-genero"
                className={styles.select}
                value={genero}
                onChange={(valor) =>
                  setGenero(
                    valor as
                      | "HOMBRE"
                      | "MUJER"
                      | "NINO"
                      | "NINA"
                      | "SIN_ESPECIFICAR",
                  )
                }
              >
                <option value="SIN_ESPECIFICAR">Sin especificar</option>
                <option value="HOMBRE">Hombre (Varón)</option>
                <option value="MUJER">Mujer (Dama)</option>
                <option value="NINO">Niño</option>
                <option value="NINA">Niña</option>
              </Select>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="prenda-tipo">
                Tipo de prenda
              </label>
              <Select
                id="prenda-tipo"
                className={styles.select}
                value={tipoPrenda}
                onChange={(valor) =>
                  setTipoPrenda(
                    valor as "VENTA" | "OBSEQUIO" | "MUESTRA",
                  )
                }
              >
                <option value="VENTA">Venta</option>
                <option value="OBSEQUIO">Regalo</option>
                <option value="MUESTRA">Muestra</option>
              </Select>
              {tipoPrenda === "OBSEQUIO" && (
                <span className={styles.hintText}>
                  Camiseta de regalo acordada con Recepción. Se prepara y aparece en la confirmación, pero no se cobra ni cuenta para la cantidad contratada.
                </span>
              )}
            </div>

            <div className={styles.formGroup} style={{ justifyContent: "center" }}>
              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={esArquero}
                  onChange={(e) => { setEsArquero(e.target.checked); setDisenoId(""); }}
                />
                <span>Es arquero / guardameta</span>
              </label>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="prenda-observaciones">
              Observaciones (medidas especiales o aclaraciones, hasta 500 caracteres)
            </label>
            <textarea
              id="prenda-observaciones"
              className={styles.textarea}
              rows={2}
              maxLength={500}
              placeholder="Ej. Manga 2 cm más larga, cuello V cerrado"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={solicitarCierre}
            disabled={isPending}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={styles.btnPrimary}
            disabled={isPending}
          >
            {isPending ? "Guardando..." : textoGuardar}
          </button>
          {nuevoParticipante && !participanteCreadoId && !participanteExistente && (
            <button type="submit" id="guardar-solo-participante" className={styles.btnOutline} disabled={isPending}>
              Guardar solo participante
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export function ModalPrenda(props: ModalPrendaProps) {
  if (!props.isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <ModalPrendaForm
        key={props.prendaAEditar?.id ?? "nueva"}
        onClose={props.onClose}
        pedidoId={props.pedidoId}
        grupo={props.grupo}
        participanteId={props.participanteId}
        nombrePersona={props.nombrePersona}
        prendaAEditar={props.prendaAEditar}
        tallasDisponibles={props.tallasDisponibles}
        tiposProducto={props.tiposProducto}
        cortes={props.cortes}
        disenos={props.disenos}
        onGuardado={props.onGuardado}
      />
    </div>
  );
}
