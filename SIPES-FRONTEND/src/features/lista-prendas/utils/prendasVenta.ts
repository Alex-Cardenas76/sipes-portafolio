import type { GrupoRespuesta } from "../api/lista-prendas.api";

export function contarPrendasVenta(grupo: GrupoRespuesta): number {
  return (grupo.participantes ?? []).reduce(
    (suma, participante) => suma + (participante.prendas ?? []).filter((prenda) => prenda.tipoPrenda === "VENTA").length,
    0,
  );
}
