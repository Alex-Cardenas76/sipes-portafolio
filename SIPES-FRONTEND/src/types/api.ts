/**
 * Tipos del contrato de la API.
 *
 * `api-generado.d.ts` se genera con `npm run api:tipos` a partir de `docs/api/openapi.json`
 * y no se edita a mano. Este archivo solo da nombres cortos para usarlos.
 *
 * Ejemplo:
 *   import type { Esquema } from "@/types/api";
 *   type Pedido = Esquema<"PedidoDetalleRespuesta">;
 */
import type { components } from "./api-generado";

export type Esquema<Nombre extends keyof components["schemas"]> = components["schemas"][Nombre];

export type { components, paths, operations } from "./api-generado";
