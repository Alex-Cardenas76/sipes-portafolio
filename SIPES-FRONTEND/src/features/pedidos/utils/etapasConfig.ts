import type { PedidoDetalle } from "../types/pedido";
import type { EstadoPedido } from "@/types/pedido";
import type { BloquePedidoItem } from "../types/bloque";
import { evaluarBloquesReales } from "./bloques.utils";
import { formatDate } from "@/lib/format/date";

export interface CheckSubItem {
  label: string;
  ok: boolean;
}

export interface CheckItem {
  id: string;
  label: string;
  ok: boolean;
  detalle?: string;
  subitems?: CheckSubItem[];
}

export interface EtapaConfig {
  numero: number;
  nombreFase: string;
  titulo: string;
  detalle: string;
  siguiente?: EstadoPedido;
  siguienteLabel?: string;
  checksEnTarjetas?: boolean;
  resumenFaltantes?: (faltantes: number) => string;
  getChecks: (pedido: PedidoDetalle, totalPrendas: number, bloques?: BloquePedidoItem[]) => CheckItem[];
}

/**
 * Guía de etapas del pedido, una por cada estado del backend (ver GUIA_BACKEND_PARA_FRONTEND.md, sección 5.1).
 *
 * Los `checks` solo incluyen lo que el frontend puede comprobar con los datos que ya tiene.
 * Las condiciones que valida la base de datos (confirmación aceptada, adelanto completo, preparación
 * aprobada) no se repiten aquí: el backend las exige al avanzar y responde 409 con el motivo,
 * que la pantalla muestra tal cual.
 *
 * `siguiente` solo existe donde el cambio se pide con `PATCH /api/pedidos/:id/estado`.
 * Producción, entrega y cancelación avanzan con sus propias operaciones.
 */
export const ETAPAS_CONFIG: Record<EstadoPedido, EtapaConfig> = {
  BORRADOR: {
    numero: 1,
    nombreFase: "Borrador",
    titulo: "Apertura y compromiso de entrega",
    detalle: "Registra el cliente y acuerda la fecha de entrega para iniciar la orden.",
    siguiente: "EN_CONFIGURACION",
    siguienteLabel: "Ir a Configuración",
    getChecks: (p) => [
      { id: "cli", label: "Cliente asignado", ok: Boolean(p.cliente?.id), detalle: p.cliente?.id ? p.cliente.nombreFacturacion : "Asigna el cliente al pedido" },
      { id: "fec", label: "Fecha de entrega", ok: Boolean(p.fechaCompromiso), detalle: p.fechaCompromiso ? formatDate(p.fechaCompromiso) : "Fecha pendiente de definir" },
    ],
  },
  EN_CONFIGURACION: {
    numero: 2,
    nombreFase: "Configuración",
    titulo: "Estructuración técnica del pedido",
    detalle: "Define los grupos y los diseños antes de abrir la recolección de la lista.",
    siguiente: "EN_RECOLECCION",
    siguienteLabel: "Abrir recolección de tallas",
    getChecks: (_p, totalPrendas) => [
      {
        id: "grp",
        label: "Grupo de prendas",
        ok: totalPrendas > 0,
        detalle: totalPrendas > 0 ? `${totalPrendas} prendas contratadas` : "Crea un grupo y completa su configuración",
      },
    ],
  },
  EN_RECOLECCION: {
    numero: 3,
    nombreFase: "Recolección",
    titulo: "Consolidación de participantes y tallas",
    detalle: "Carga los participantes y sus prendas, y cierra Lista y Diseño para pasar a revisión.",
    siguiente: "EN_REVISION",
    siguienteLabel: "Pasar a Revisión",
    resumenFaltantes: (n) => `Falta cerrar ${n} de 2 bloques`,
    getChecks: (_p, _total, bloques) => {
      const g = evaluarBloquesReales(bloques || []);
      return [
        { id: "blk-lista", label: "Bloque Lista de prendas", ok: g.lista.cerrado, detalle: g.lista.cerrado ? "Lista cerrada" : "Cierra la lista de prendas" },
        { id: "blk-diseno", label: "Bloque de Diseño", ok: g.diseno.cerrado, detalle: g.diseno.cerrado ? "Diseño cerrado" : "Cierra el diseño (mockup aprobado)" },
      ];
    },
  },
  EN_REVISION: {
    numero: 4,
    nombreFase: "Revisión",
    titulo: "Cotización y adelanto",
    detalle: "Con Lista y Diseño cerrados, confirma los costos, registra la aceptación de la confirmación y el adelanto para pasar a Diseño.",
    siguiente: "EN_DISENO",
    siguienteLabel: "Pasar a Diseño",
    // El sistema exige confirmación aceptada y adelanto completo; se valida en el servidor.
    getChecks: () => [],
  },
  EN_DISENO: {
    numero: 5,
    nombreFase: "Diseño técnico",
    titulo: "Preparación para producción",
    detalle: "Diseño completa la preparación técnica y Recepción la aprueba para pasar a la cola de producción.",
    siguiente: "COLA_PRODUCCION",
    siguienteLabel: "Enviar a cola de producción",
    // El sistema exige una preparación aprobada sobre los cierres vigentes; se valida en el servidor.
    getChecks: () => [],
  },
  COLA_PRODUCCION: {
    numero: 6,
    nombreFase: "Cola de producción",
    titulo: "En espera de producción",
    detalle: "El operario de producción inicia la producción desde la pantalla de Producción.",
    getChecks: () => [],
  },
  EN_PRODUCCION: {
    numero: 7,
    nombreFase: "Producción",
    titulo: "Fabricación en taller",
    detalle: "Corte, sublimación y armado. El operario de producción registra la finalización.",
    getChecks: () => [],
  },
  LISTO_PARA_ENTREGA: {
    numero: 8,
    nombreFase: "En entrega",
    titulo: "Despacho y liquidación",
    detalle: "Registra los datos de entrega y la clave de recojo; Despacho confirma la entrega.",
    getChecks: () => [],
  },
  ENTREGADO: {
    numero: 9,
    nombreFase: "Entregado",
    titulo: "Pedido entregado",
    detalle: "El pedido cerró su ciclo y no admite más cambios.",
    getChecks: () => [],
  },
  CANCELADO: {
    numero: 0,
    nombreFase: "Cancelado",
    titulo: "Pedido cancelado",
    detalle: "Salió del flujo de producción.",
    getChecks: () => [],
  },
};
