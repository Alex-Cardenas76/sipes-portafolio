/**
 * Redirecciones de rutas antiguas a las nuevas.
 *
 * Cuando una persona mueve una pantalla a su ruta nueva, agrega aquí UNA línea con la
 * ruta antigua, para que los marcadores y enlaces viejos sigan funcionando. Cada quien
 * agrega solo sus líneas, al final de su bloque, y no toca `next.config.ts`.
 *
 * Ejemplo:
 *   { source: "/usuarios", destination: "/administracion/usuarios" },
 *   { source: "/pedidos/:id/participantes", destination: "/pedidos/:id/lista?vista=participantes" },
 *
 * No hay redirección para `/grupo/:token`: los enlaces antiguos por grupo ya no existen en
 * el backend y hay que emitir un enlace nuevo del pedido (`/lista/:token`).
 */
export interface Redireccion {
  source: string;
  destination: string;
}

export const REDIRECCIONES: Redireccion[] = [
  // Persona 1 (usuarios, pedidos, historial, entrega, notificaciones, registro de cambios)
  { source: "/usuarios", destination: "/administracion/usuarios" },
  { source: "/pedidos/:id/estado", destination: "/pedidos/:id" },
  { source: "/auditoria", destination: "/registro-cambios" },
  { source: "/pedidos/:id/envio", destination: "/pedidos/:id/entrega" },
  { source: "/pedidos/:id/bitacora", destination: "/pedidos/:id/historial" },

  // Persona 2 (lista de prendas, comercial)
  { source: "/pedidos/:id/proforma", destination: "/pedidos/:id/comercial" },
  { source: "/pedidos/:id/participantes", destination: "/pedidos/:id/lista?vista=participantes" },
  { source: "/pedidos/:id/prendas", destination: "/pedidos/:id/lista?vista=prendas" },

  // Persona 3 (diseños, preparación)
  { source: "/pedidos/:id/mockup", destination: "/pedidos/:id/disenos" },
  { source: "/pedidos/:id/diseno", destination: "/pedidos/:id/disenos" },

  // Persona 4 (clientes, catálogos, tarifas, taller, producción, portal del cliente)
  { source: "/catalogos", destination: "/administracion/catalogos" },
  { source: "/taller", destination: "/taller/nestings" },
  { source: "/pedidos/:id/diseno/produccion", destination: "/pedidos/:id/produccion" },
];
