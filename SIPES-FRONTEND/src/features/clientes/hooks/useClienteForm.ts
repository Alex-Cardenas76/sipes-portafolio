"use client";

import { useCallback, useState } from "react";
import type { Cliente, TipoCliente, TipoDocumentoCliente } from "@/lib/clientes/types";
import type {
  ClienteFormValues,
  ContactoFormRow,
  CreateClienteInput,
  CreateContactoInput,
  UpdateClienteInput,
} from "../types/cliente";
import { tipoDocumentoFijo, validarClienteForm } from "../utils/validacion";

export type { ContactoFormRow, ClienteFormValues };

function nuevoLocalId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function crearContactoVacio(esPrincipal: boolean): ContactoFormRow {
  return {
    localId: nuevoLocalId(),
    nombreCompleto: "",
    cargo: "",
    email: "",
    telefono: "",
    tipoDocumento: "",
    numeroDocumento: "",
    esPrincipal,
    esRepresentanteLegal: false,
    recibeComprobante: false,
  };
}

function textoOpcional(valor: string): string | undefined {
  const limpio = valor.trim();
  return limpio ? limpio : undefined;
}

function contactoAInput(contacto: ContactoFormRow): CreateContactoInput {
  const numeroDocumento = contacto.numeroDocumento.trim();

  return {
    nombreCompleto: contacto.nombreCompleto.trim(),
    cargo: textoOpcional(contacto.cargo),
    email: textoOpcional(contacto.email),
    telefono: textoOpcional(contacto.telefono),
    tipoDocumento: numeroDocumento ? contacto.tipoDocumento || undefined : undefined,
    numeroDocumento: numeroDocumento || undefined,
    esPrincipal: contacto.esPrincipal,
    esRepresentanteLegal: contacto.esRepresentanteLegal,
    recibeComprobante: contacto.recibeComprobante,
  };
}

function contactosIniciales(
  cliente: Cliente | null | undefined,
  conContactos: boolean,
): ContactoFormRow[] {
  if (!conContactos || cliente?.tipo === "PARTICULAR") return [];
  if (!cliente || cliente.contactos.length === 0) return [crearContactoVacio(true)];

  return cliente.contactos.map((contacto) => ({
    localId: nuevoLocalId(),
    nombreCompleto: contacto.nombreCompleto,
    cargo: contacto.cargo ?? "",
    email: contacto.email ?? "",
    telefono: contacto.telefono ?? "",
    tipoDocumento: contacto.tipoDocumento ?? "",
    numeroDocumento: contacto.numeroDocumento ?? "",
    esPrincipal: contacto.esPrincipal,
    esRepresentanteLegal: contacto.esRepresentanteLegal,
    recibeComprobante: contacto.recibeComprobante,
  }));
}

function buildSeed(
  cliente: Cliente | null | undefined,
  conContactos: boolean,
): ClienteFormValues {
  return {
    tipo: cliente?.tipo ?? "PROMOCION",
    tipoDocumento: cliente?.tipoDocumento ?? "DNI",
    numeroDocumento: cliente?.numeroDocumento ?? "",
    nombreFacturacion: cliente?.nombreFacturacion ?? "",
    nombreComercial: cliente?.nombreComercial ?? "",
    direccion: cliente?.direccion ?? "",
    distrito: cliente?.distrito ?? "",
    provincia: cliente?.provincia ?? "",
    departamento: cliente?.departamento ?? "",
    observaciones: cliente?.observaciones ?? "",
    telefono: "",
    email: "",
    contactos: contactosIniciales(cliente, conContactos),
  };
}

export function useClienteForm(initial?: Cliente | null, conContactos = true) {
  const [values, setValues] = useState<ClienteFormValues>(() =>
    buildSeed(initial, conContactos),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const reset = useCallback(
    (cliente?: Cliente | null) => {
      setValues(buildSeed(cliente, conContactos));
      setFieldErrors({});
    },
    [conContactos],
  );

  const setTipo = useCallback(
    (tipo: TipoCliente) => {
      setValues((prev) => {
        const fijo = tipoDocumentoFijo(tipo);
        const tipoDocumento = fijo ?? prev.tipoDocumento;
        const conservarDocumento = tipoDocumento === prev.tipoDocumento;
        const contactos =
          conContactos && tipo !== "PARTICULAR" && prev.contactos.length === 0
            ? [crearContactoVacio(true)]
            : prev.contactos;

        return {
          ...prev,
          tipo,
          tipoDocumento,
          numeroDocumento: conservarDocumento ? prev.numeroDocumento : "",
          nombreComercial: tipoDocumento === "RUC" ? prev.nombreComercial : "",
          contactos,
        };
      });
    },
    [conContactos],
  );

  const setTipoDocumento = useCallback((tipoDocumento: TipoDocumentoCliente) => {
    setValues((prev) => ({
      ...prev,
      tipoDocumento,
      numeroDocumento: tipoDocumento === prev.tipoDocumento ? prev.numeroDocumento : "",
      nombreComercial: tipoDocumento === "RUC" ? prev.nombreComercial : "",
    }));
  }, []);

  const setField = useCallback(
    <K extends keyof ClienteFormValues>(key: K, value: ClienteFormValues[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const addContacto = useCallback(() => {
    setValues((prev) => ({
      ...prev,
      contactos: [...prev.contactos, crearContactoVacio(prev.contactos.length === 0)],
    }));
  }, []);

  const removeContacto = useCallback((localId: string) => {
    setValues((prev) => ({
      ...prev,
      contactos:
        prev.contactos.length <= 1
          ? prev.contactos
          : prev.contactos.filter((contacto) => contacto.localId !== localId),
    }));
  }, []);

  const setContactoPrincipal = useCallback((localId: string) => {
    setValues((prev) => ({
      ...prev,
      contactos: prev.contactos.map((contacto) => ({
        ...contacto,
        esPrincipal: contacto.localId === localId,
      })),
    }));
  }, []);

  const updateContacto = useCallback(
    (localId: string, patch: Partial<Omit<ContactoFormRow, "localId">>) => {
      setValues((prev) => ({
        ...prev,
        contactos: prev.contactos.map((contacto) =>
          contacto.localId === localId ? { ...contacto, ...patch } : contacto,
        ),
      }));
    },
    [],
  );

  const validate = useCallback(
    (): Record<string, string> | null => validarClienteForm(values, conContactos),
    [values, conContactos],
  );

  const buildCreatePayload = useCallback((): CreateClienteInput => {
    const base: CreateClienteInput = {
      tipo: values.tipo,
      tipoDocumento: values.tipoDocumento,
      numeroDocumento: values.numeroDocumento.trim(),
      nombreFacturacion: values.nombreFacturacion.trim(),
      nombreComercial:
        values.tipoDocumento === "RUC" ? textoOpcional(values.nombreComercial) : undefined,
      direccion: textoOpcional(values.direccion),
      distrito: textoOpcional(values.distrito),
      provincia: textoOpcional(values.provincia),
      departamento: textoOpcional(values.departamento),
      observaciones: textoOpcional(values.observaciones),
    };

    if (!conContactos) return base;

    if (values.tipo === "PARTICULAR") {
      return {
        ...base,
        telefono: textoOpcional(values.telefono),
        email: textoOpcional(values.email),
      };
    }

    return { ...base, contactos: values.contactos.map(contactoAInput) };
  }, [values, conContactos]);

  const buildUpdatePayload = useCallback(
    (): UpdateClienteInput => ({
      tipo: values.tipo,
      tipoDocumento: values.tipoDocumento,
      numeroDocumento: values.numeroDocumento.trim(),
      nombreFacturacion: values.nombreFacturacion.trim(),
      nombreComercial:
        values.tipoDocumento === "RUC" ? values.nombreComercial.trim() : undefined,
      direccion: values.direccion.trim(),
      distrito: values.distrito.trim(),
      provincia: values.provincia.trim(),
      departamento: values.departamento.trim(),
      observaciones: values.observaciones.trim(),
    }),
    [values],
  );

  return {
    values,
    conContactos,
    fieldErrors,
    setFieldErrors,
    setTipo,
    setTipoDocumento,
    setField,
    addContacto,
    removeContacto,
    setContactoPrincipal,
    updateContacto,
    validate,
    buildCreatePayload,
    buildUpdatePayload,
    reset,
  };
}

export type UseClienteFormResult = ReturnType<typeof useClienteForm>;
