export interface PosicionMenu {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxAlto: number;
}

const ALTO_MAXIMO_MENU = 280;
const ESPACIO_MINIMO_ABAJO = 200;
const ANCHO_MINIMO_MENU = 180;

/** Calcula donde dibujar el menu junto a un campo: debajo si cabe y, si no, encima. */
export function posicionMenu(campo: HTMLElement | null): PosicionMenu | null {
  const caja = campo?.getBoundingClientRect();
  if (!caja) return null;
  const abajo = window.innerHeight - caja.bottom - 8;
  const arriba = caja.top - 8;
  const hacerArriba = abajo < ESPACIO_MINIMO_ABAJO && arriba > abajo;
  const ancho = Math.max(caja.width, ANCHO_MINIMO_MENU);
  return {
    left: Math.max(8, Math.min(caja.left, window.innerWidth - ancho - 8)),
    width: ancho,
    maxAlto: Math.max(120, Math.min(ALTO_MAXIMO_MENU, hacerArriba ? arriba : abajo)),
    ...(hacerArriba ? { bottom: window.innerHeight - caja.top + 4 } : { top: caja.bottom + 4 }),
  };
}
