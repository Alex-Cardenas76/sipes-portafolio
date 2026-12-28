"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Lock, X } from "lucide-react";
import type { AtributoCatalogo, TipoProductoCatalogo } from "@/lib/catalogos/types";
import { opcionesCorte } from "@/lib/catalogos/corteGrupo";
import { actionActualizarGrupo, actionCrearGrupo } from "../actions/lista-prendas.actions";
import type { GrupoRespuesta } from "../api/lista-prendas.api";
import { useSesionExpirada } from "../hooks/useSesionExpirada";
import styles from "./lista-prendas.module.css";

import { Select } from "@/components/ui/Select/Select";
const CORTE_POR_PRENDA = "__por_prenda__";

interface ModalGrupoProps {
  isOpen: boolean;
  onClose: () => void;
  pedidoId: string;
  grupoAEditar?: GrupoRespuesta | null;
  tiposProducto: TipoProductoCatalogo[];
  atributosCatalogo: AtributoCatalogo[];
  onGuardado?: () => void;
}

function ModalGrupoForm({
  onClose,
  pedidoId,
  grupoAEditar,
  tiposProducto,
  atributosCatalogo,
  onGuardado,
}: Omit<ModalGrupoProps, "isOpen">) {
  const [nombre, setNombre] = useState(grupoAEditar?.nombre ?? "");
  const [tipoProductoId, setTipoProductoId] = useState(grupoAEditar?.tipoProductoId ?? tiposProducto[0]?.id ?? "");
  const [variosProductos, setVariosProductos] = useState(Boolean(grupoAEditar?.productosPermitidosIds?.length));
  const [productosPermitidos, setProductosPermitidos] = useState(grupoAEditar?.productosPermitidosIds ?? []);
  const [cantidadContratada, setCantidadContratada] = useState(grupoAEditar ? String(grupoAEditar.cantidadContratada) : "");
  const [politicaNumeracion, setPoliticaNumeracion] = useState<"LIBRE" | "UNICA">(grupoAEditar?.politicaNumeracion ?? "LIBRE");
  const [corteValorId, setCorteValorId] = useState(grupoAEditar ? (grupoAEditar.corteValorId ?? CORTE_POR_PRENDA) : "");
  const [observaciones, setObservaciones] = useState(grupoAEditar?.observaciones ?? "");
  const [justificacionDiferenciaCantidad, setJustificacionDiferenciaCantidad] = useState(
    grupoAEditar?.justificacionDiferenciaCantidad ?? "",
  );
  const tieneAdicional = Boolean(observaciones.trim() || justificacionDiferenciaCantidad.trim());
  const [adicionalAbierto, setAdicionalAbierto] = useState(tieneAdicional);
  const cortes = [...opcionesCorte(atributosCatalogo), { value: CORTE_POR_PRENDA, label: "Por prenda" }];
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const redirigirSiSesionExpirada = useSesionExpirada();

  const esEdicion = Boolean(grupoAEditar);

  const tieneCambios = nombre !== (grupoAEditar?.nombre ?? "") ||
    (!esEdicion && (variosProductos || productosPermitidos.length > 0)) ||
    tipoProductoId !== (grupoAEditar?.tipoProductoId ?? tiposProducto[0]?.id ?? "") ||
    cantidadContratada !== (grupoAEditar ? String(grupoAEditar.cantidadContratada) : "") ||
    politicaNumeracion !== (grupoAEditar?.politicaNumeracion ?? "LIBRE") ||
    corteValorId !== (grupoAEditar ? (grupoAEditar.corteValorId ?? CORTE_POR_PRENDA) : "") ||
    observaciones !== (grupoAEditar?.observaciones ?? "") ||
    justificacionDiferenciaCantidad !== (grupoAEditar?.justificacionDiferenciaCantidad ?? "");

  function solicitarCierre() {
    if (isPending) return;
    if (!tieneCambios || window.confirm("¿Descartar los cambios sin guardar?")) onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      setError("El nombre del grupo es obligatorio.");
      return;
    }

    const cantidad = parseInt(cantidadContratada, 10);
    if (isNaN(cantidad) || cantidad < 1) {
      setError("Indica una cantidad contratada de 1 o más.");
      return;
    }

    if (!esEdicion && variosProductos && productosPermitidos.length < 2) {
      setError("Selecciona al menos dos productos para el grupo.");
      return;
    }
    if (!esEdicion && !variosProductos && !tipoProductoId) {
      setError("Debes seleccionar un tipo de producto.");
      return;
    }

    if (!corteValorId) {
      setError("Selecciona el corte del grupo.");
      return;
    }

    const corteParaGuardar = corteValorId === CORTE_POR_PRENDA ? null : corteValorId;
    const tienePrendas = grupoAEditar?.participantes.some((persona) => persona.prendas.length > 0);
    if (grupoAEditar && tienePrendas && corteParaGuardar && corteParaGuardar !== grupoAEditar.corteValorId) {
      const etiqueta = cortes.find((opcion) => opcion.value === corteParaGuardar)?.label;
      if (!window.confirm(`Las prendas registradas cambiarán al corte ${etiqueta ?? "seleccionado"}. ¿Continuar?`)) return;
    }

    startTransition(async () => {
      if (esEdicion && grupoAEditar) {
        const res = await actionActualizarGrupo(pedidoId, grupoAEditar.id, {
          nombre: nombreLimpio,
          cantidadContratada: cantidad,
          politicaNumeracion,
          corteValorId: corteParaGuardar,
          observaciones: observaciones.trim() || null,
          justificacionDiferenciaCantidad: justificacionDiferenciaCantidad.trim() || null,
        });
        if (redirigirSiSesionExpirada(res)) return;

        if (res.ok) {
          onGuardado?.();
          onClose();
        } else {
          setError(res.error ?? "No se pudo actualizar el grupo.");
        }
      } else {
        const res = await actionCrearGrupo(pedidoId, {
          nombre: nombreLimpio,
          tipoProductoId: variosProductos ? productosPermitidos[0] : tipoProductoId,
          ...(variosProductos ? { productosPermitidosIds: productosPermitidos } : {}),
          cantidadContratada: cantidad,
          politicaNumeracion,
          corteValorId: corteParaGuardar,
          observaciones: observaciones.trim() || undefined,
          justificacionDiferenciaCantidad: justificacionDiferenciaCantidad.trim() || undefined,
        });
        if (redirigirSiSesionExpirada(res)) return;

        if (res.ok) {
          onGuardado?.();
          onClose();
        } else {
          setError(res.error ?? "No se pudo crear el grupo.");
        }
      }
    });
  }

  return (
    <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
      <div className={styles.modalHeader}>
        <h2 className={styles.modalTitle}>{esEdicion ? "Editar grupo" : "Nuevo grupo"}</h2>
        <button type="button" className={styles.btnIcon} onClick={solicitarCierre} aria-label="Cerrar modal">
          <X size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className={styles.modalBody}>
          {error && <div className={styles.errorText}>{error}</div>}

          <div className={styles.filaNombre}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="nombre-grupo">
                Nombre del grupo *
              </label>
              <input
                id="nombre-grupo"
                autoComplete="off"
                className={styles.input}
                type="text"
                placeholder="Ej. Primaria - Varones"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="cantidad-contratada">
                Cantidad contratada *
              </label>
              <input
                id="cantidad-contratada"
                className={styles.input}
                type="number"
                min="1"
                value={cantidadContratada}
                onChange={(e) => setCantidadContratada(e.target.value)}
                required
              />
            </div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.formGroup} title={esEdicion ? "Los productos se definen al crear el grupo." : undefined}>
              <label className={styles.label} htmlFor="modalidad-producto">Productos del grupo {esEdicion && <Lock size={12} className={styles.iconoCandado} aria-label="No se puede cambiar" />}</label>
              <Select id="modalidad-producto" value={variosProductos ? "varios" : "uno"} disabled={esEdicion} onChange={(valor) => setVariosProductos(valor === "varios")}>
                <option value="uno">Un solo producto</option>
                <option value="varios">Varios productos</option>
              </Select>
              {variosProductos ? (
                <fieldset className={styles.productosGrupo}>
                  <legend>Productos permitidos</legend>
                  {tiposProducto.filter((producto) => producto.activo || productosPermitidos.includes(producto.id)).map((producto) => (
                    <label key={producto.id}>
                      <input type="checkbox" checked={productosPermitidos.includes(producto.id)} disabled={esEdicion} onChange={(evento) => {
                        const marcado = evento.currentTarget.checked;
                        setProductosPermitidos((actuales) => marcado ? [...actuales, producto.id] : actuales.filter((id) => id !== producto.id));
                      }} />
                      {producto.nombre}
                    </label>
                  ))}
                </fieldset>
              ) : <>
              <label className={styles.label} htmlFor="tipo-producto">
                Tipo de producto *
              </label>
              <Select
                id="tipo-producto"
                className={styles.select}
                value={tipoProductoId}
                onChange={(valor) => setTipoProductoId(valor)}
                disabled={esEdicion}
                required
              >
                {tiposProducto.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.nombre}
                  </option>
                ))}
              </Select>
              </>}
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="politica-numeracion">
                Política de numeración
              </label>
              <Select
                id="politica-numeracion"
                className={styles.select}
                value={politicaNumeracion}
                onChange={(valor) => setPoliticaNumeracion(valor as "LIBRE" | "UNICA")}
              >
                <option value="LIBRE">LIBRE (se permiten números repetidos)</option>
                <option value="UNICA">ÚNICA (no permite números duplicados)</option>
              </Select>
            </div>
          </div>

          <div className={styles.formGroup}>
            <span className={styles.label} id="corte-grupo-etiqueta">
              Corte *
            </span>
            {cortes.length <= 4 ? (
              <div className={styles.opcionesCorte} role="radiogroup" aria-labelledby="corte-grupo-etiqueta">
                {cortes.map((opcion) => (
                  <button
                    key={opcion.value}
                    type="button"
                    role="radio"
                    aria-checked={corteValorId === opcion.value}
                    className={`${styles.opcionCorte} ${corteValorId === opcion.value ? styles.opcionCorteActiva : ""}`}
                    onClick={() => setCorteValorId(opcion.value)}
                  >
                    {opcion.label}
                  </button>
                ))}
              </div>
            ) : (
              <Select
                id="corte-grupo"
                className={styles.select}
                value={corteValorId}
                onChange={(valor) => setCorteValorId(valor)}
                aria-label="Corte"
              >
                <option value="">Selecciona el corte</option>
                {cortes.map((opcion) => (
                  <option key={opcion.value} value={opcion.value}>
                    {opcion.label}
                  </option>
                ))}
              </Select>
            )}
            <span className={styles.hintText}>{corteValorId === CORTE_POR_PRENDA
              ? "Cada prenda elige su corte. Las prendas registradas conservan el corte que ya tienen."
              : "Las prendas usan el corte del grupo, salvo que tengan una excepción."}</span>
          </div>

          <div className={styles.seccionPlegable}>
            <button
              type="button"
              className={styles.seccionPlegableBoton}
              onClick={() => setAdicionalAbierto((abierto) => !abierto)}
              aria-expanded={adicionalAbierto}
            >
              <ChevronDown size={16} className={adicionalAbierto ? styles.chevronAbierto : undefined} aria-hidden="true" />
              Información adicional
              {!adicionalAbierto && tieneAdicional && <span className={styles.puntoAviso}>con datos</span>}
            </button>

            {adicionalAbierto && (
              <div className={styles.seccionPlegableCuerpo}>
                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="observaciones-grupo">
                    Observaciones del grupo
                  </label>
                  <textarea
                    id="observaciones-grupo"
                    className={styles.textarea}
                    rows={2}
                    placeholder="Notas o especificaciones para este grupo"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} htmlFor="justificacion-diferencia">
                    Justificación de diferencia de cantidad
                  </label>
                  <input
                    id="justificacion-diferencia"
                    className={styles.input}
                    type="text"
                    placeholder="Obligatoria si las prendas reales no coinciden con la contratada"
                    value={justificacionDiferenciaCantidad}
                    onChange={(e) => setJustificacionDiferenciaCantidad(e.target.value)}
                  />
                  <span className={styles.hintText}>
                    Si hay diferencia entre cantidad contratada y prendas cargadas, este campo evita el bloqueo de cierre.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button type="button" className={styles.btnOutline} onClick={solicitarCierre} disabled={isPending}>
            Cancelar
          </button>
          <button type="submit" className={styles.btnPrimary} disabled={isPending}>
            {isPending ? "Guardando..." : esEdicion ? "Guardar cambios" : "Crear grupo"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ModalGrupo(props: ModalGrupoProps) {
  if (!props.isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <ModalGrupoForm
        key={props.grupoAEditar?.id ?? "nuevo"}
        onClose={props.onClose}
        pedidoId={props.pedidoId}
        grupoAEditar={props.grupoAEditar}
        tiposProducto={props.tiposProducto}
        atributosCatalogo={props.atributosCatalogo}
        onGuardado={props.onGuardado}
      />
    </div>
  );
}
