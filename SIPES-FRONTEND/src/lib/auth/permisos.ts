import type { EstadoPedido } from "@/types/pedido";
import type { RolUsuario } from "./roles";

/**
 * Qué rol puede ejecutar cada acción. Se construye a partir de la columna
 * "Quién puede llamarlo" de GUIA_BACKEND_PARA_FRONTEND.md y de MATRIZ_ROLES.md
 * (copia en docs/api/MATRIZ_ROLES.md).
 *
 * Esto solo decide qué mostrar u ocultar. El backend siempre vuelve a validar
 * y responde 403 si el rol no corresponde, así que nunca confiar solo en esto.
 *
 * Para agregar una acción: añadir la clave aquí, con los roles de la guía.
 */
const ADM = "ADMINISTRADOR" as const;
const REC = "RECEPCIONISTA" as const;
const DIS = "DISENO" as const;
const OPE = "OPERARIO_PRODUCCION" as const;
const DES = "DESPACHO" as const;
const TODOS: readonly RolUsuario[] = [ADM, REC, DIS, OPE, DES];

export const PERMISOS = {
  // Pedidos
  "pedido.crear": [ADM, REC],
  "pedido.editar": [ADM, REC],
  "pedido.cancelar": [ADM, REC],
  "pedido.entregar": [DES, REC, ADM],
  "pedido.fijarFechaPedido": [ADM],

  // Bloques (cierre y reapertura de Diseño y Lista)
  "bloque.cerrar": [ADM, REC],
  "bloque.reabrir": [ADM, REC],
  "bloque.acusar": [ADM, DIS, OPE],

  // Lista de prendas
  "lista.escribir": [ADM, REC],
  "lista.enlaceCliente": [ADM, REC],
  "lista.documentosFuente": [ADM, REC],

  // Diseño
  "diseno.escribir": [ADM, REC, DIS],
  "diseno.revisarMockup": [ADM, REC],

  // Comercial
  "comercial.ver": [ADM, REC],
  "comercial.escribir": [ADM, REC],
  "confirmacion.ver": [ADM, REC],
  "confirmacion.aceptar": [ADM, REC],
  "regalos.gestionar": [ADM, REC],
  "banderola.referencia": [ADM, REC],
  "banderola.ver": [ADM, REC, DIS],
  "tarifas.ver": [ADM, REC],
  "tarifas.escribir": [ADM],
  "empresa.editar": [ADM],

  // Entrega
  "entrega.ver": [ADM, REC, DES],
  "entrega.guardar": [ADM, REC],
  "entrega.guiaYClave": [ADM, REC, DES],
  "entrega.regalo": [ADM, REC, DES],

  // Preparación, producción y nesting
  "preparacion.escribir": [ADM, DIS],
  "preparacion.revisar": [ADM, REC],
  "produccion.operar": [OPE],
  "nesting.escribir": [ADM, DIS, OPE],

  // Solicitudes de cambio
  "solicitud.crear": [ADM, REC],
  "solicitud.atender": TODOS,

  // Clientes
  "cliente.escribir": [ADM, REC],
  "cliente.activarDesactivar": [ADM],
  "cliente.verificarRepresentacion": [ADM],

  // Administración
  "catalogo.escribir": [ADM],
  "usuario.administrar": [ADM],

  // Lecturas abiertas a todo usuario autenticado
  "auditoria.ver": TODOS,
  "notificacion.ver": TODOS,
} as const satisfies Record<string, readonly RolUsuario[]>;

export type Permiso = keyof typeof PERMISOS;

export function puede(rol: string | null | undefined, permiso: Permiso): boolean {
  if (!rol) return false;
  return (PERMISOS[permiso] as readonly string[]).includes(rol);
}

/**
 * Cambios de estado que se piden con `PATCH /api/pedidos/:id/estado`.
 * Los demás estados avanzan por su propia operación (producción inicia y
 * finaliza, despacho entrega, cancelar tiene su ruta).
 */
const ESTADOS_POR_CAMBIO_MANUAL: Partial<Record<EstadoPedido, readonly RolUsuario[]>> = {
  EN_CONFIGURACION: [ADM, REC],
  EN_RECOLECCION: [ADM, REC],
  EN_REVISION: [ADM, REC],
  EN_DISENO: [ADM, REC],
  COLA_PRODUCCION: [ADM, DIS],
};

export function puedeCambiarEstadoA(rol: string | null | undefined, destino: EstadoPedido): boolean {
  if (!rol) return false;
  return (ESTADOS_POR_CAMBIO_MANUAL[destino] as readonly string[] | undefined)?.includes(rol) ?? false;
}
