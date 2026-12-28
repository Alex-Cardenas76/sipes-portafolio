"use client";

import { CampoFecha } from "@/components/ui/CampoFecha";
import { SelectorImagen } from "@/components/ui/SelectorImagen";

import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Select } from "@/components/ui/Select/Select";
import type { FirmarConfirmacion } from "../api/confirmaciones.api";
import styles from "./comercial.module.css";

const FORMATO_DNI = /^\d{8}$/;
const LIMITE_CAPTURA_BYTES = 10 * 1024 * 1024;
const TIPOS_CAPTURA = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

type Canal = FirmarConfirmacion["canalAceptacion"];

const CANALES: Array<{ value: Canal; label: string }> = [
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "LLAMADA", label: "Llamada" },
  { value: "PRESENCIAL", label: "Presencial" },
  { value: "OTRO", label: "Otro" },
];

function hoyEnLima(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
}

function diaEnLima(iso: string | null): string | undefined {
  if (!iso) return undefined;
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Lima" });
}

interface AceptarConfirmacionModalProps {
  contacto: { nombre: string; telefono: string };
  emitidaEn: string | null;
  pendiente: boolean;
  error: string | null;
  onError: (mensaje: string | null) => void;
  onAceptar: (datos: FirmarConfirmacion | FormData) => void;
  onCancelar: () => void;
}

export function AceptarConfirmacionModal({ contacto, emitidaEn, pendiente, error, onError, onAceptar, onCancelar }: AceptarConfirmacionModalProps) {
  const [nombre, setNombre] = useState(contacto.nombre);
  const [dni, setDni] = useState("");
  const [telefono, setTelefono] = useState(contacto.telefono);
  const [canal, setCanal] = useState<Canal>("WHATSAPP");
  const [fecha, setFecha] = useState(hoyEnLima());
  const [captura, setCaptura] = useState<File | null>(null);
  const minimo = diaEnLima(emitidaEn);
  const maximo = hoyEnLima();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    onError(null);
    const nombreLimpio = nombre.trim();
    const dniLimpio = dni.trim();
    if (!nombreLimpio) return onError("Indica el nombre del cliente que aceptó.");
    if (!FORMATO_DNI.test(dniLimpio)) return onError("El DNI debe tener 8 dígitos.");
    if (!fecha) return onError("Indica la fecha en que el cliente aceptó.");
    if (fecha > maximo) return onError("La fecha de aceptación no puede ser futura.");
    if (minimo && fecha < minimo) return onError("La fecha de aceptación no puede ser anterior a la emisión del documento.");
    if (captura) {
      if (!TIPOS_CAPTURA.includes(captura.type)) return onError("La captura debe ser PNG, JPG, WEBP o PDF.");
      if (captura.size > LIMITE_CAPTURA_BYTES) return onError("La captura supera el límite de 10 MB.");
    }
    const telefonoLimpio = telefono.trim();
    if (captura) {
      const datos = new FormData();
      datos.set("nombre", nombreLimpio);
      datos.set("dni", dniLimpio);
      datos.set("canalAceptacion", canal);
      datos.set("fechaAceptacion", fecha);
      if (telefonoLimpio) datos.set("telefono", telefonoLimpio);
      datos.set("archivo", captura);
      onAceptar(datos);
      return;
    }
    onAceptar({
      metodo: "BOTON",
      nombre: nombreLimpio,
      dni: dniLimpio,
      canalAceptacion: canal,
      fechaAceptacion: fecha,
      ...(telefonoLimpio ? { telefono: telefonoLimpio } : {}),
    });
  }

  return createPortal(
    <div className={styles.modalFirmaFondo}>
      <div
        className={styles.modalFirma}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-aceptacion"
        onClick={(evento) => evento.stopPropagation()}
      >
        <h2 id="titulo-aceptacion" className={styles.sectionTitle}>
          Registrar aceptación del cliente
        </h2>
        <p className={styles.hint}>
          Registra lo que el cliente confirmó. El sistema guarda además quién y cuándo hizo el registro. Corrige el nombre si quien aceptó es otra persona.
        </p>
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <form className={styles.modalFirmaForm} onSubmit={enviar}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="aceptacion-nombre">Nombre del cliente *</label>
              <input id="aceptacion-nombre" className={styles.input} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
            </div>
            <div className={styles.field}>
              <label htmlFor="aceptacion-dni">DNI *</label>
              <input
                id="aceptacion-dni"
                className={styles.input}
                inputMode="numeric"
                maxLength={8}
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="aceptacion-canal">Canal *</label>
              <Select id="aceptacion-canal" value={canal} onChange={(valor) => setCanal(valor as Canal)} options={CANALES} />
            </div>
            <div className={styles.field}>
              <label htmlFor="aceptacion-fecha">Fecha de aceptación *</label>
              <CampoFecha
                id="aceptacion-fecha"
                className={styles.input}
                min={minimo}
                max={maximo}
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="aceptacion-telefono">Teléfono</label>
              <input id="aceptacion-telefono" className={styles.input} inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
            </div>
            <SelectorImagen
              etiqueta="Captura de la conversación (opcional)"
              ayuda="PNG, JPG, WEBP o PDF de hasta 10 MB."
              permitePdf
              limiteMb={10}
              deshabilitado={pendiente}
              onArchivo={setCaptura}
            />
          </div>

          <div className={styles.actions}>
            <button type="submit" className={styles.button} disabled={pendiente}>
              {pendiente ? "Guardando..." : "Registrar aceptación"}
            </button>
            <button type="button" className={styles.buttonSecondary} disabled={pendiente} onClick={onCancelar}>
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
