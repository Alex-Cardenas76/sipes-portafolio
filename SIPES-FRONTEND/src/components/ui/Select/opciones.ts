import { Children, Fragment, isValidElement, type ReactNode } from "react";

export interface OpcionSelect {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Fila del menu: una opcion elegible o el titulo de un grupo (`<optgroup>`). */
export type FilaSelect = ({ tipo: "opcion" } & OpcionSelect) | { tipo: "grupo"; label: string };

interface PropsOpcion {
  value?: string | number;
  label?: string;
  disabled?: boolean;
  children?: ReactNode;
}

function texto(nodo: ReactNode): string {
  if (nodo === null || nodo === undefined || typeof nodo === "boolean") return "";
  if (typeof nodo === "string" || typeof nodo === "number") return String(nodo);
  if (Array.isArray(nodo)) return nodo.map(texto).join("");
  if (isValidElement(nodo)) return texto((nodo.props as PropsOpcion).children);
  return "";
}

/** Convierte los hijos `<option>` / `<optgroup>` (como en un select nativo) en filas para el menu. */
export function filasDesdeHijos(hijos: ReactNode, filas: FilaSelect[] = []): FilaSelect[] {
  Children.forEach(hijos, (hijo) => {
    if (!isValidElement(hijo)) return;
    const props = hijo.props as PropsOpcion;
    if (hijo.type === Fragment) {
      filasDesdeHijos(props.children, filas);
    } else if (hijo.type === "option") {
      const label = texto(props.children);
      filas.push({ tipo: "opcion", value: props.value !== undefined ? String(props.value) : label, label, disabled: props.disabled });
    } else if (hijo.type === "optgroup") {
      filas.push({ tipo: "grupo", label: props.label ?? "" });
      filasDesdeHijos(props.children, filas);
    }
  });
  return filas;
}

export function filasDesdeOpciones(opciones: OpcionSelect[]): FilaSelect[] {
  return opciones.map((opcion) => ({ tipo: "opcion", ...opcion }));
}

export function normalizar(textoLibre: string) {
  return textoLibre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}
