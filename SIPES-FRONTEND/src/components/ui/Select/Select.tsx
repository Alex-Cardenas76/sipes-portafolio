"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { posicionMenu, type PosicionMenu } from "./posicionMenu";
import { filasDesdeHijos, filasDesdeOpciones, normalizar, type FilaSelect, type OpcionSelect } from "./opciones";
import styles from "./select.module.css";

export type { OpcionSelect } from "./opciones";

interface SelectProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  /** Opciones como datos. Alternativa: pasar `<option>` y `<optgroup>` como hijos, igual que un select nativo. */
  options?: OpcionSelect[];
  children?: ReactNode;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  "aria-label"?: string;
}

/** Listas con mas opciones que esto muestran un buscador dentro del menu. */
const UMBRAL_BUSQUEDA = 8;

function suscribirTactil(avisar: () => void) {
  const consulta = window.matchMedia("(pointer: coarse)");
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

const esTactil = () => window.matchMedia("(pointer: coarse)").matches;

/**
 * Desplegable con el menu propio del sistema (el menu nativo no se puede estilizar).
 * Se usa igual que un select: con `options` o con hijos `<option>`. Con `name` envia su valor en los formularios.
 * En pantallas tactiles usa el selector nativo del telefono, que es mas comodo con el dedo.
 */
export function Select({
  id,
  name,
  value,
  defaultValue,
  onChange,
  options,
  children,
  placeholder = "Selecciona una opción",
  disabled = false,
  required = false,
  className,
  ...resto
}: SelectProps) {
  const tactil = useSyncExternalStore(suscribirTactil, esTactil, () => false);
  const idLista = useId();
  const botonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buscadorRef = useRef<HTMLInputElement>(null);
  const escrito = useRef({ texto: "", temporizador: 0 });
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [activo, setActivo] = useState(0);
  const [posicion, setPosicion] = useState<PosicionMenu | null>(null);

  const filas = useMemo<FilaSelect[]>(() => (options ? filasDesdeOpciones(options) : filasDesdeHijos(children)), [options, children]);
  const primera = filas.find((fila) => fila.tipo === "opcion");
  const [interno, setInterno] = useState(defaultValue ?? (primera?.tipo === "opcion" ? primera.value : ""));
  const valorActual = value ?? interno;

  const cantidadOpciones = filas.filter((fila) => fila.tipo === "opcion").length;
  const conBuscador = cantidadOpciones > UMBRAL_BUSQUEDA;
  const visibles = useMemo(() => {
    const filtro = normalizar(busqueda.trim());
    if (!filtro) return filas;
    return filas.filter((fila) => fila.tipo === "opcion" && normalizar(fila.label).includes(filtro));
  }, [filas, busqueda]);
  const seleccionada = filas.find((fila) => fila.tipo === "opcion" && fila.value === valorActual);

  function siguienteElegible(desde: number, paso: 1 | -1) {
    for (let i = desde; i >= 0 && i < visibles.length; i += paso) {
      const fila = visibles[i];
      if (fila.tipo === "opcion" && !fila.disabled) return i;
    }
    return -1;
  }

  function calcularPosicion() {
    setPosicion(posicionMenu(botonRef.current));
  }

  function abrir() {
    if (disabled) return;
    setBusqueda("");
    const elegida = filas.findIndex((fila) => fila.tipo === "opcion" && fila.value === valorActual);
    setActivo(elegida >= 0 ? elegida : Math.max(0, siguienteElegible(0, 1)));
    calcularPosicion();
    setAbierto(true);
  }

  function cerrar(devolverFoco = true) {
    setAbierto(false);
    if (devolverFoco) botonRef.current?.focus();
  }

  function elegir(fila: FilaSelect | undefined) {
    if (!fila || fila.tipo !== "opcion" || fila.disabled) return;
    setInterno(fila.value);
    onChange?.(fila.value);
    cerrar();
  }

  useEffect(() => {
    if (!abierto) return;
    function fuera(evento: MouseEvent) {
      const destino = evento.target as Node;
      if (menuRef.current?.contains(destino) || botonRef.current?.contains(destino)) return;
      setAbierto(false);
    }
    document.addEventListener("mousedown", fuera);
    window.addEventListener("resize", calcularPosicion);
    window.addEventListener("scroll", calcularPosicion, true);
    return () => {
      document.removeEventListener("mousedown", fuera);
      window.removeEventListener("resize", calcularPosicion);
      window.removeEventListener("scroll", calcularPosicion, true);
    };
  }, [abierto]);

  useEffect(() => {
    if (abierto && conBuscador) buscadorRef.current?.focus();
  }, [abierto, conBuscador]);

  useEffect(() => {
    if (abierto) document.getElementById(`${idLista}-${activo}`)?.scrollIntoView({ block: "nearest" });
  }, [abierto, activo, idLista]);

  function buscarPorTecla(tecla: string) {
    const memoria = escrito.current;
    window.clearTimeout(memoria.temporizador);
    memoria.texto += tecla.toLowerCase();
    memoria.temporizador = window.setTimeout(() => (memoria.texto = ""), 700);
    const indice = visibles.findIndex((fila) => fila.tipo === "opcion" && normalizar(fila.label).startsWith(normalizar(memoria.texto)));
    if (indice >= 0) setActivo(indice);
  }

  function alTeclear(evento: KeyboardEvent) {
    if (!abierto) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(evento.key)) {
        evento.preventDefault();
        abrir();
      }
      return;
    }
    const mover = (indice: number) => indice >= 0 && setActivo(indice);
    switch (evento.key) {
      case "ArrowDown":
        evento.preventDefault();
        mover(siguienteElegible(activo + 1, 1));
        break;
      case "ArrowUp":
        evento.preventDefault();
        mover(siguienteElegible(activo - 1, -1));
        break;
      case "Home":
        evento.preventDefault();
        mover(siguienteElegible(0, 1));
        break;
      case "End":
        evento.preventDefault();
        mover(siguienteElegible(visibles.length - 1, -1));
        break;
      case "Enter":
        evento.preventDefault();
        elegir(visibles[activo]);
        break;
      case "Escape":
        evento.preventDefault();
        evento.stopPropagation();
        cerrar();
        break;
      case "Tab":
        setAbierto(false);
        break;
      default:
        if (!conBuscador && evento.key.length === 1 && evento.key !== " ") buscarPorTecla(evento.key);
    }
  }

  if (tactil) {
    return (
      <select
        id={id}
        name={name}
        className={className ?? styles.nativo}
        {...(value !== undefined ? { value } : { defaultValue })}
        disabled={disabled}
        required={required}
        title={seleccionada?.label}
        aria-label={resto["aria-label"]}
        onChange={(evento) => onChange?.(evento.target.value)}
      >
        {options
          ? options.map((opcion) => (
              <option key={opcion.value} value={opcion.value} disabled={opcion.disabled}>
                {opcion.label}
              </option>
            ))
          : children}
      </select>
    );
  }

  return (
    <>
      <button
        ref={botonRef}
        id={id}
        type="button"
        className={`${styles.boton} ${className ?? ""}`}
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? idLista : undefined}
        aria-label={resto["aria-label"]}
        onClick={() => (abierto ? cerrar(false) : abrir())}
        onKeyDown={alTeclear}
      >
        <span title={seleccionada?.label} className={seleccionada ? styles.valor : styles.marcador}>{seleccionada?.label ?? placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" className={abierto ? styles.flechaAbierta : styles.flecha} />
      </button>
      {required ? (
        <input
          className={styles.requerido}
          tabIndex={-1}
          aria-hidden="true"
          required
          name={name}
          value={valorActual}
          onChange={() => undefined}
        />
      ) : (
        name && <input type="hidden" name={name} value={valorActual} />
      )}
      {abierto &&
        posicion &&
        createPortal(
          <div
            ref={menuRef}
            className={styles.menu}
            style={{ left: posicion.left, width: posicion.width, top: posicion.top, bottom: posicion.bottom }}
          >
            {conBuscador && (
              <label className={styles.buscador}>
                <Search size={14} aria-hidden="true" />
                <input
                  ref={buscadorRef}
                  value={busqueda}
                  placeholder="Buscar..."
                  aria-label="Buscar opción"
                  onChange={(evento) => {
                    setBusqueda(evento.target.value);
                    setActivo(0);
                  }}
                  onKeyDown={alTeclear}
                />
              </label>
            )}
            <ul id={idLista} role="listbox" className={styles.lista} style={{ maxHeight: posicion.maxAlto }}>
              {visibles.length === 0 && <li className={styles.vacio}>Sin resultados</li>}
              {visibles.map((fila, indice) =>
                fila.tipo === "grupo" ? (
                  <li key={`grupo-${indice}`} role="presentation" className={styles.grupo}>
                    {fila.label}
                  </li>
                ) : (
                  <li
                    key={`${fila.value}-${indice}`}
                    id={`${idLista}-${indice}`}
                    role="option"
                    aria-selected={fila.value === valorActual}
                    aria-disabled={fila.disabled || undefined}
                    className={`${styles.opcion} ${indice === activo ? styles.opcionActiva : ""} ${fila.value === valorActual ? styles.opcionElegida : ""} ${fila.disabled ? styles.opcionInactiva : ""}`}
                    onMouseDown={(evento) => evento.preventDefault()}
                    onMouseEnter={() => !fila.disabled && setActivo(indice)}
                    onClick={() => elegir(fila)}
                  >
                    <span>{fila.label}</span>
                    {fila.value === valorActual && <Check size={15} aria-hidden="true" />}
                  </li>
                ),
              )}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
