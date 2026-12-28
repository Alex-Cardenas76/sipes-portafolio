/**
 * Roles del sistema. Son los cinco que reconoce el backend; no se inventan roles
 * en el frontend. Fuente: docs/api/openapi.json (RegisterDto.rol).
 */
export type RolUsuario =
  | "ADMINISTRADOR"
  | "RECEPCIONISTA"
  | "DISENO"
  | "OPERARIO_PRODUCCION"
  | "DESPACHO";

export interface RolConfig {
  rol: RolUsuario;
  label: string;
  descripcion: string;
  permisos: string[];
}

export const ROLES_CONFIG: Record<RolUsuario, RolConfig> = {
  ADMINISTRADOR: {
    rol: "ADMINISTRADOR",
    label: "Administración",
    descripcion:
      "Gestiona usuarios, catálogos y tarifas, y puede operar casi todo el sistema. No inicia producción ni confirma entregas.",
    permisos: [
      "Usuarios, catálogos y tarifas",
      "Pedidos, clientes y lista de prendas",
      "Diseño, cotización y entrega (preparación)",
      "Registro de cambios completo",
    ],
  },
  RECEPCIONISTA: {
    rol: "RECEPCIONISTA",
    label: "Recepción",
    descripcion:
      "Atiende al cliente: registra clientes y pedidos, arma la lista de prendas, cotiza, cobra y prepara la entrega.",
    permisos: [
      "Alta y edición de clientes y pedidos",
      "Lista de prendas y enlace del cliente",
      "Confirmación de pedido, proformas y pagos",
      "Aprobar mockups y revisar preparaciones",
    ],
  },
  DISENO: {
    rol: "DISENO",
    label: "Diseño",
    descripcion:
      "Crea diseños, versiones y colores, y prepara los datos técnicos para producción.",
    permisos: [
      "Diseños, versiones y colores",
      "Preparación de producción",
      "Aprobar cola de producción",
      "Distribuciones de impresión (nesting)",
    ],
  },
  OPERARIO_PRODUCCION: {
    rol: "OPERARIO_PRODUCCION",
    label: "Producción",
    descripcion:
      "Trabaja en el taller: inicia y finaliza la producción y administra las distribuciones de impresión.",
    permisos: [
      "Iniciar y finalizar producción",
      "Distribuciones de impresión (nesting)",
      "Acuse de recibo de versiones",
    ],
  },
  DESPACHO: {
    rol: "DESPACHO",
    label: "Despacho",
    descripcion:
      "Entrega los pedidos terminados: registra guía y clave de recojo y confirma la entrega.",
    permisos: [
      "Datos de entrega, guía y clave de recojo",
      "Confirmar la entrega del pedido",
    ],
  },
};

export const ROLES_DISPONIBLES: Array<{ rol: RolUsuario; label: string }> = (
  Object.values(ROLES_CONFIG) as RolConfig[]
).map(({ rol, label }) => ({ rol, label }));

export function esRolUsuario(valor: unknown): valor is RolUsuario {
  return typeof valor === "string" && valor in ROLES_CONFIG;
}
