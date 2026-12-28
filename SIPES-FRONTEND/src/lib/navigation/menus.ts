import type { RolUsuario } from "@/lib/auth/roles";

/**
 * Menús laterales del sistema. Es el único lugar donde se declaran los enlaces.
 *
 * Cómo se usa durante la migración:
 * - `listo: false`  la pantalla todavía no existe: el enlace NO se muestra.
 * - `listo: true`   la pantalla existe: el enlace se muestra solo a los roles de `roles`.
 *
 * Quien termina una pantalla solo cambia `listo`. No se tocan
 * los componentes del sidebar.
 */

export type IconoMenu =
  | "dashboard"
  | "pedidos"
  | "clientes"
  | "taller"
  | "notificaciones"
  | "usuarios"
  | "catalogos"
  | "tarifas"
  | "registro"
  | "resumen"
  | "datos"
  | "lista"
  | "disenos"
  | "comercial"
  | "preparacion"
  | "produccion"
  | "entrega"
  | "historial"
  | "mockup"
  | "participantes"
  | "prendas";

export interface ItemMenu {
  etiqueta: string;
  href: string;
  icono: IconoMenu;
  /** Roles que ven el enlace. Es una comodidad visual: el backend vuelve a validar. */
  roles: readonly RolUsuario[];
  listo: boolean;
  /** `exacto`: activo solo en esa URL. `prefijo` (por defecto): activo también en sus subrutas. */
  coincidencia?: "exacto" | "prefijo";
}

export interface SeccionMenu {
  titulo: string;
  items: ItemMenu[];
}

const ADM: RolUsuario = "ADMINISTRADOR";
const REC: RolUsuario = "RECEPCIONISTA";
const DIS: RolUsuario = "DISENO";
const OPE: RolUsuario = "OPERARIO_PRODUCCION";
const DES: RolUsuario = "DESPACHO";
const TODOS: readonly RolUsuario[] = [ADM, REC, DIS, OPE, DES];

/** Menú general (fuera de un pedido). */
export const MENU_PRINCIPAL: SeccionMenu[] = [
  {
    titulo: "",
    items: [
      { etiqueta: "Dashboard", href: "/resumen-operativo", icono: "dashboard", roles: [ADM, REC], listo: true },
      { etiqueta: "Dashboard", href: "/dashboard", icono: "dashboard", roles: [DIS, OPE, DES], listo: true },
    ],
  },
  {
    titulo: "Operación",
    items: [
      { etiqueta: "Pedidos", href: "/pedidos", icono: "pedidos", roles: TODOS, listo: true },
      { etiqueta: "Producción", href: "/produccion", icono: "produccion", roles: [ADM, OPE], listo: true },
      { etiqueta: "Entregas", href: "/despacho", icono: "entrega", roles: [ADM, REC, DES], listo: true },
      { etiqueta: "Clientes", href: "/clientes", icono: "clientes", roles: [ADM, REC], listo: true },
      { etiqueta: "Distribuciones de impresión", href: "/taller/nestings", icono: "taller", roles: [ADM, DIS, OPE], listo: true },
      { etiqueta: "Notificaciones", href: "/notificaciones", icono: "notificaciones", roles: TODOS, listo: true },
    ],
  },
  {
    titulo: "Administración",
    items: [
      { etiqueta: "Usuarios", href: "/administracion/usuarios", icono: "usuarios", roles: [ADM], listo: true },
      { etiqueta: "Catálogos", href: "/administracion/catalogos", icono: "catalogos", roles: [ADM], listo: true },
      { etiqueta: "Tarifas", href: "/administracion/tarifas", icono: "tarifas", roles: [ADM, REC], listo: true },
      { etiqueta: "Datos de la empresa", href: "/administracion/empresa", icono: "datos", roles: [ADM], listo: true },
      { etiqueta: "Registro de cambios", href: "/registro-cambios", icono: "registro", roles: [ADM], listo: true },
    ],
  },
];

/** Menú dentro de un pedido: el mismo en todas sus etapas. */
export function menuPedido(pedidoId: string): SeccionMenu[] {
  const base = `/pedidos/${encodeURIComponent(pedidoId)}`;
  return [
    {
      titulo: "Pedido",
      items: [
        // Legado: hoy /pedidos/:id muestra los datos y /estado el avance. Pasan a Resumen y Datos.
        { etiqueta: "Resumen", href: base, icono: "resumen", roles: TODOS, listo: true, coincidencia: "exacto" },
        { etiqueta: "Datos del pedido", href: `${base}/datos`, icono: "datos", roles: TODOS, listo: true },
        { etiqueta: "Notificaciones", href: `${base}/notificaciones`, icono: "notificaciones", roles: TODOS, listo: true },
      ],
    },
    {
      titulo: "Etapas",
      items: [
        { etiqueta: "Lista de prendas", href: `${base}/lista`, icono: "lista", roles: TODOS, listo: true },
        { etiqueta: "Diseños", href: `${base}/disenos`, icono: "disenos", roles: TODOS, listo: true },
        { etiqueta: "Cotización y pagos", href: `${base}/comercial`, icono: "comercial", roles: [ADM, REC], listo: true },
        { etiqueta: "Preparación", href: `${base}/preparacion`, icono: "preparacion", roles: [ADM, REC, DIS], listo: true },
        { etiqueta: "Producción", href: `${base}/produccion`, icono: "produccion", roles: TODOS, listo: true },
        { etiqueta: "Entrega", href: `${base}/entrega`, icono: "entrega", roles: [ADM, REC, DES], listo: true },
        { etiqueta: "Historial", href: `${base}/historial`, icono: "historial", roles: TODOS, listo: true },
      ],
    },
  ];
}

/** Deja solo los enlaces que existen y que el rol puede ver; descarta las secciones que quedan vacías. */
export function menuParaRol(secciones: SeccionMenu[], rol: RolUsuario | null | undefined): SeccionMenu[] {
  if (!rol) return [];
  return secciones
    .map((seccion) => ({
      ...seccion,
      items: seccion.items.filter((item) => item.listo && item.roles.includes(rol)),
    }))
    .filter((seccion) => seccion.items.length > 0);
}

/** Verdadero si el enlace corresponde a la ruta actual. */
export function itemActivo(item: ItemMenu, pathname: string): boolean {
  if (item.coincidencia === "exacto") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
