export type TipoBloque = "DISENO" | "LISTA" | "COMERCIAL";
export type EstadoBloque = "ABIERTO" | "EN_REVISION" | "CERRADO";

export interface VersionBloqueItem {
  id: string;
  numero: number;
  canalCierre?: "RECEPCIONISTA" | "CLIENTE_ENLACE" | "SISTEMA";
  cerradoEn?: string;
  motivoCierre?: string | null;
  acuses?: Array<{ area: "DISENO" | "PRODUCCION"; acusadoEn: string }>;
  motivoReapertura?: string | null;
  acusadoDisenoEn?: string | null;
  acusadoProduccionEn?: string | null;
  creadoEn: string;
  creadoPor: {
    id: string;
    nombre: string;
    email: string;
    rol?: string;
  };
}

export interface BloquePedidoItem {
  id: string;
  pedidoId: string;
  tipo: TipoBloque;
  estado: EstadoBloque;
  canalCierre?: "RECEPCIONISTA" | "CLIENTE_ENLACE" | "SISTEMA" | null;
  cerradoEn?: string | null;
  cerradoPorId?: string | null;
  cerradoPor?: {
    id: string;
    nombre: string;
    email: string;
    rol?: string;
  } | null;
  versiones?: VersionBloqueItem[];
}

export interface VersionPendienteAcuseItem {
  id: string;
  bloqueId: string;
  tipoBloque: TipoBloque;
  numero: number;
  motivoReapertura?: string | null;
  acusadoDisenoEn?: string | null;
  acusadoProduccionEn?: string | null;
  pendienteDiseno: boolean;
  pendienteProduccion: boolean;
  acuses?: Array<{ area: "DISENO" | "PRODUCCION"; acusadoEn: string }>;
  areasPendientes?: Array<"DISENO" | "PRODUCCION">;
  creadoEn: string;
  creadoPor: {
    id: string;
    nombre: string;
    email: string;
    rol?: string;
  };
}

export interface VersionesPendientesAcuseResponse {
  pedidoId: string;
  alertaTallerActiva: boolean;
  totalPendientes: number;
  versiones: VersionPendienteAcuseItem[];
}
