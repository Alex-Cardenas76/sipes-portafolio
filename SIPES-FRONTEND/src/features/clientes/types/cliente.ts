import type { Esquema } from "@/types/api";
import type { TipoCliente, TipoDocumentoCliente } from "@/lib/clientes/types";

export type CreateClienteInput = Esquema<"CreateClienteDto">;
export type UpdateClienteInput = Esquema<"UpdateClienteDto">;
export type CreateContactoInput = Esquema<"CreateClienteContactoDto">;
export type UpdateContactoInput = Esquema<"UpdateClienteContactoDto">;

export interface ContactoFormRow {
  localId: string;
  nombreCompleto: string;
  cargo: string;
  email: string;
  telefono: string;
  tipoDocumento: TipoDocumentoCliente | "";
  numeroDocumento: string;
  esPrincipal: boolean;
  esRepresentanteLegal: boolean;
  recibeComprobante: boolean;
}

export interface ClienteFormValues {
  tipo: TipoCliente;
  tipoDocumento: TipoDocumentoCliente;
  numeroDocumento: string;
  nombreFacturacion: string;
  nombreComercial: string;
  direccion: string;
  distrito: string;
  provincia: string;
  departamento: string;
  observaciones: string;
  telefono: string;
  email: string;
  contactos: ContactoFormRow[];
}
