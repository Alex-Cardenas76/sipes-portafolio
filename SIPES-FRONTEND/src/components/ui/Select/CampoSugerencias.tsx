"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { normalizar } from "./opciones";
import { posicionMenu, type PosicionMenu } from "./posicionMenu";
import styles from "./select.module.css";

interface CampoSugerenciasProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (valor: string) => void;
  /** Valores propuestos; la persona puede elegir uno o escribir otro distinto. */
  sugerencias: string[];
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

/** Campo de texto libre con un menu de sugerencias propio (reemplaza al datalist nativo, que no se puede estilizar). */
export function CampoSugerencias({
  id,
  name,
  value,
  onChange,
  sugerencias,
  className,
  placeholder,
  disabled = false,
}: CampoSugerenciasProps) {
  const idLista = useId();
  const campoRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [posicion, setPosicion] = useState<PosicionMenu | null>(null);

  const visibles = useMemo(() => {
    const filtro = normalizar(value.trim());
    return filtro ? sugerencias.filter((texto) => normalizar(texto).includes(filtro) && normalizar(texto) !== filtro) : sugerencias;
  }, [sugerencias, value]);

  function abrir() {
    if (disabled) return;
    setPosicion(posicionMenu(campoRef.current));
    setAbierto(true);
  }

  function elegir(texto: string) {
    onChange(texto);
    setAbierto(false);
    setActivo(-1);
  }

  useEffect(() => {
    if (!abierto) return;
    const reubicar = () => setPosicion(posicionMenu(campoRef.current));
    function fuera(evento: MouseEvent) {
      const destino = evento.target as Node;
      if (menuRef.current?.contains(destino) || campoRef.current?.contains(destino)) return;
      setAbierto(false);
    }
    document.addEventListener("mousedown", fuera);
    window.addEventListener("resize", reubicar);
    window.addEventListener("scroll", reubicar, true);
    return () => {
      document.removeEventListener("mousedown", fuera);
      window.removeEventListener("resize", reubicar);
      window.removeEventListener("scroll", reubicar, true);
    };
  }, [abierto]);

  useEffect(() => {
    if (abierto && activo >= 0) document.getElementById(`${idLista}-${activo}`)?.scrollIntoView({ block: "nearest" });
  }, [abierto, activo, idLista]);

  function alTeclear(evento: KeyboardEvent) {
    if (!abierto) {
      if (evento.key === "ArrowDown") {
        evento.preventDefault();
        abrir();
      }
      return;
    }
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      setActivo((actual) => Math.min(visibles.length - 1, actual + 1));
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      setActivo((actual) => Math.max(0, actual - 1));
    } else if (evento.key === "Enter" && activo >= 0 && visibles[activo]) {
      evento.preventDefault();
      elegir(visibles[activo]);
    } else if (evento.key === "Escape") {
      evento.stopPropagation();
      setAbierto(false);
    } else if (evento.key === "Tab") {
      setAbierto(false);
    }
  }

  return (
    <>
      <span className={styles.envoltorioCampo}>
        <input
          ref={campoRef}
          id={id}
          name={name}
          className={`${styles.campoTexto} ${styles.campoConFlecha} ${className ?? ""}`}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          role="combobox"
          aria-expanded={abierto && visibles.length > 0}
          aria-autocomplete="list"
          aria-controls={abierto ? idLista : undefined}
          onFocus={abrir}
          onClick={abrir}
          onChange={(evento) => {
            onChange(evento.target.value);
            setActivo(-1);
            if (!abierto) abrir();
          }}
          onKeyDown={alTeclear}
        />
        <button
          type="button"
          tabIndex={-1}
          className={styles.flechaCampo}
          aria-label={abierto ? "Cerrar sugerencias" : "Ver sugerencias"}
          disabled={disabled}
          onMouseDown={(evento) => evento.preventDefault()}
          onClick={() => {
            if (abierto) setAbierto(false);
            else {
              campoRef.current?.focus();
              abrir();
            }
          }}
        >
          <ChevronDown size={16} aria-hidden="true" className={abierto ? styles.flechaAbierta : styles.flecha} />
        </button>
      </span>
      {abierto &&
        posicion &&
        visibles.length > 0 &&
        createPortal(
          <div
            ref={menuRef}
            className={styles.menu}
            style={{ left: posicion.left, width: posicion.width, top: posicion.top, bottom: posicion.bottom }}
          >
            <ul id={idLista} role="listbox" className={styles.lista} style={{ maxHeight: posicion.maxAlto }}>
              {visibles.map((texto, indice) => (
                <li
                  key={texto}
                  id={`${idLista}-${indice}`}
                  role="option"
                  aria-selected={indice === activo}
                  className={`${styles.opcion} ${indice === activo ? styles.opcionActiva : ""}`}
                  onMouseDown={(evento) => evento.preventDefault()}
                  onMouseEnter={() => setActivo(indice)}
                  onClick={() => elegir(texto)}
                >
                  <span>{texto}</span>
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
