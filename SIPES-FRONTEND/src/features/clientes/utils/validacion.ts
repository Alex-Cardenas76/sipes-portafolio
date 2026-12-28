import { z } from "zod";
import type { TipoCliente, TipoDocumentoCliente } from "@/lib/clientes/types";
import type { ClienteFormValues } from "../types/cliente";

export const TIPOS_CLIENTE: Array<{ value: TipoCliente; label: string }> = [
  { value: "COLEGIO", label: "Colegio / Escuela" },
  { value: "PROMOCION", label: "Promoción escolar" },
  { value: "CLUB", label: "Club deportivo / Academia" },
  { value: "EMPRESA", label: "Empresa / Corporativo" },
  { value: "PARTICULAR", label: "Particular / Evento" },
];

export const TIPOS_DOCUMENTO: Array<{ value: TipoDocumentoCliente; label: string }> = [
  { value: "DNI", label: "DNI" },
  { value: "RUC", label: "RUC" },
];

const TIPOS_CLIENTE_VALIDOS = ["COLEGIO", "PROMOCION", "CLUB", "EMPRESA", "PARTICULAR"] as const;
const TIPOS_DOCUMENTO_VALIDOS = ["DNI", "RUC"] as const;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOCUMENTO_REGEX: Record<TipoDocumentoCliente, RegExp> = {
  DNI: /^\d{8}$/,
  RUC: /^\d{11}$/,
};

/** PARTICULAR siempre usa DNI; COLEGIO, CLUB y EMPRESA siempre usan RUC; PROMOCION elige. */
export function tipoDocumentoFijo(tipo: TipoCliente): TipoDocumentoCliente | null {
  if (tipo === "PARTICULAR") return "DNI";
  if (tipo === "COLEGIO" || tipo === "CLUB" || tipo === "EMPRESA") return "RUC";
  return null;
}

export function validarDocumento(
  tipoDocumento: TipoDocumentoCliente,
  numeroDocumento: string | null | undefined,
): string | null {
  if (!DOCUMENTO_REGEX[tipoDocumento].test(numeroDocumento?.trim() ?? "")) {
    return tipoDocumento === "DNI"
      ? "El DNI debe tener 8 dígitos."
      : "El RUC debe tener 11 dígitos.";
  }
  return null;
}

const contactoSchema = z
  .object({
    nombreCompleto: z.string().trim().min(1, "El nombre del contacto es obligatorio."),
    cargo: z.string(),
    email: z.union([z.literal(""), z.string().email("El correo del contacto no es válido.")]),
    telefono: z.string(),
    tipoDocumento: z.union([z.literal(""), z.enum(TIPOS_DOCUMENTO_VALIDOS)]),
    numeroDocumento: z.string(),
    esPrincipal: z.boolean(),
    esRepresentanteLegal: z.boolean(),
    recibeComprobante: z.boolean(),
  })
  .superRefine((contacto, ctx) => {
    if (!contacto.tipoDocumento && contacto.numeroDocumento.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tipoDocumento"],
        message: "Elige el tipo de documento.",
      });
    }
    if (contacto.tipoDocumento && !contacto.numeroDocumento.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["numeroDocumento"],
        message: "Escribe el número de documento.",
      });
    }
    if (contacto.tipoDocumento && contacto.numeroDocumento.trim()) {
      const error = validarDocumento(contacto.tipoDocumento, contacto.numeroDocumento);
      if (error) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["numeroDocumento"], message: error });
      }
    }
  });

const clienteBaseSchema = z
  .object({
    tipo: z.enum(TIPOS_CLIENTE_VALIDOS),
    tipoDocumento: z.enum(TIPOS_DOCUMENTO_VALIDOS),
    numeroDocumento: z.string(),
    nombreFacturacion: z.string(),
    email: z.union([z.literal(""), z.string().email("El correo no es válido.")]),
  })
  .superRefine((cliente, ctx) => {
    const fijo = tipoDocumentoFijo(cliente.tipo);
    if (fijo && cliente.tipoDocumento !== fijo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tipoDocumento"],
        message: `Este tipo de cliente exige ${fijo}.`,
      });
    }

    const errorDocumento = cliente.tipo === "PARTICULAR" && !cliente.numeroDocumento.trim()
      ? null
      : validarDocumento(cliente.tipoDocumento, cliente.numeroDocumento);
    if (errorDocumento) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["numeroDocumento"],
        message: errorDocumento,
      });
    }

    if (!cliente.nombreFacturacion.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nombreFacturacion"],
        message:
          cliente.tipoDocumento === "RUC"
            ? "La razón social es obligatoria."
            : "El nombre completo es obligatorio.",
      });
    }
  });

function erroresDeZod(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of error.issues) {
    const clave = issue.path.length > 0 ? issue.path.map(String).join(".") : "_general";
    if (!errores[clave]) errores[clave] = issue.message;
  }
  return errores;
}

export function validarClienteForm(
  values: ClienteFormValues,
  conContactos: boolean,
): Record<string, string> | null {
  const errores: Record<string, string> = {};
  const base = clienteBaseSchema.safeParse(values);
  if (!base.success) Object.assign(errores, erroresDeZod(base.error));

  if (!conContactos) {
    return Object.keys(errores).length > 0 ? errores : null;
  }

  if (values.tipo === "PARTICULAR") {
    if (!values.telefono.trim() && !values.email.trim()) {
      errores.telefono = "Registra un teléfono o un correo de contacto.";
    }
  } else if (values.contactos.length === 0) {
    errores.contactos = "Debe registrar al menos un contacto.";
  } else {
    if (values.contactos.filter((contacto) => contacto.esPrincipal).length !== 1) {
      errores.contactos = "Debe marcar exactamente un contacto como principal.";
    }

    values.contactos.forEach((contacto, indice) => {
      const resultado = contactoSchema.safeParse(contacto);
      if (resultado.success) return;

      for (const issue of resultado.error.issues) {
        const clave = ["contactos", String(indice), ...issue.path.map(String)].join(".");
        if (!errores[clave]) errores[clave] = issue.message;
      }
    });
  }

  return Object.keys(errores).length > 0 ? errores : null;
}

interface ContactoApi {
  nombreCompleto?: string;
  cargo?: string;
  email?: string;
  telefono?: string;
  tipoDocumento?: TipoDocumentoCliente;
  numeroDocumento?: string;
  esPrincipal?: boolean;
  esRepresentanteLegal?: boolean;
  recibeComprobante?: boolean;
}

export function validarContactoApi(
  contacto: ContactoApi,
  prefijo = "",
  requerirNombre = true,
): Record<string, string> {
  const errores: Record<string, string> = {};

  if (requerirNombre || contacto.nombreCompleto !== undefined) {
    if (!contacto.nombreCompleto?.trim()) {
      errores[`${prefijo}nombreCompleto`] = "El nombre del contacto es obligatorio.";
    }
  }

  const tieneTipo = Boolean(contacto.tipoDocumento);
  const tieneNumero = Boolean(contacto.numeroDocumento?.trim());
  if (tieneTipo !== tieneNumero) {
    errores[`${prefijo}numeroDocumento`] = "El tipo y el número de documento van juntos.";
  } else if (contacto.tipoDocumento && tieneNumero) {
    const error = validarDocumento(contacto.tipoDocumento, contacto.numeroDocumento);
    if (error) errores[`${prefijo}numeroDocumento`] = error;
  }

  if (contacto.email?.trim() && !EMAIL_REGEX.test(contacto.email.trim())) {
    errores[`${prefijo}email`] = "El correo del contacto no es válido.";
  }

  return errores;
}

interface ClienteApi {
  tipo?: TipoCliente;
  tipoDocumento?: TipoDocumentoCliente;
  numeroDocumento?: string | null;
  nombreFacturacion?: string;
  telefono?: string;
  email?: string;
  contactos?: ContactoApi[];
}

export function validarClienteApi(
  cliente: ClienteApi,
  conContactos: boolean,
): Record<string, string> {
  const errores: Record<string, string> = {};

  if (!cliente.tipo) {
    errores.tipo = "El tipo de cliente es obligatorio.";
  }

  if (!cliente.tipoDocumento) {
    errores.tipoDocumento = "El tipo de documento es obligatorio.";
  } else {
    const fijo = tipoDocumentoFijo(cliente.tipo ?? "PROMOCION");
    if (cliente.tipo && fijo && cliente.tipoDocumento !== fijo) {
      errores.tipoDocumento = `Este tipo de cliente exige ${fijo}.`;
    }

    const error = cliente.tipo === "PARTICULAR" && !cliente.numeroDocumento?.trim()
      ? null
      : validarDocumento(cliente.tipoDocumento, cliente.numeroDocumento);
    if (error) errores.numeroDocumento = error;
  }

  if (!cliente.nombreFacturacion?.trim()) {
    errores.nombreFacturacion =
      cliente.tipoDocumento === "RUC"
        ? "La razón social es obligatoria."
        : "El nombre completo es obligatorio.";
  }

  if (cliente.email?.trim() && !EMAIL_REGEX.test(cliente.email.trim())) {
    errores.email = "El correo no es válido.";
  }

  if (conContactos) {
    const contactos = cliente.contactos ?? [];
    const particularSinContactos = cliente.tipo === "PARTICULAR" && contactos.length === 0;

    if (particularSinContactos) {
      if (!cliente.telefono?.trim() && !cliente.email?.trim()) {
        errores.telefono = "Registra un teléfono o un correo de contacto.";
      }
    } else if (contactos.length === 0) {
      errores.contactos = "Debe registrar al menos un contacto.";
    } else {
      if (contactos.filter((contacto) => contacto.esPrincipal).length !== 1) {
        errores.contactos = "Debe marcar exactamente un contacto como principal.";
      }
      contactos.forEach((contacto, indice) => {
        Object.assign(errores, validarContactoApi(contacto, `contactos.${indice}.`));
      });
    }
  }

  return errores;
}
