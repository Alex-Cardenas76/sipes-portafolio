"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionGuardarEmpresa } from "../actions/empresa.actions";
import type { ConfiguracionEmpresa } from "../api/empresa.api";
import styles from "./empresa.module.css";

type Texto = "razonSocial" | "numeroCuenta" | "cci" | "telefono" | "instagram" | "servicioPorDefecto" | "tiempoEntrega" | "inicioProyecto";

const CAMPOS: Array<{ clave: Texto; etiqueta: string; maximo: number; ayuda?: string }> = [
  { clave: "razonSocial", etiqueta: "Razón social del titular de la cuenta", maximo: 120 },
  { clave: "numeroCuenta", etiqueta: "Número de cuenta", maximo: 40 },
  { clave: "cci", etiqueta: "Código de cuenta interbancario (CCI)", maximo: 40 },
  { clave: "telefono", etiqueta: "Teléfono", maximo: 30 },
  { clave: "instagram", etiqueta: "Instagram", maximo: 60 },
  { clave: "servicioPorDefecto", etiqueta: "Servicio por defecto", maximo: 200 },
  {
    clave: "tiempoEntrega",
    etiqueta: "Tiempo de entrega",
    maximo: 120,
    ayuda: "Se imprime tal cual en el documento. Ej.: 7 días hábiles.",
  },
  { clave: "inicioProyecto", etiqueta: "Inicio del proyecto", maximo: 200 },
];

const GRUPOS: Array<{ titulo: string; ayuda: string; claves: Texto[] }> = [
  {
    titulo: "Datos legales y cuenta bancaria",
    ayuda: "Aparecen en los métodos de pago de las proformas.",
    claves: ["razonSocial", "numeroCuenta", "cci"],
  },
  { titulo: "Contacto del documento", ayuda: "Aparecen en el pie de la proforma.", claves: ["telefono", "instagram"] },
  {
    titulo: "Servicio y plazos",
    ayuda: "Textos que se imprimen en el documento.",
    claves: ["servicioPorDefecto", "tiempoEntrega", "inicioProyecto"],
  },
];

function valoresIniciales(empresa: ConfiguracionEmpresa | null): Record<Texto, string> {
  return {
    razonSocial: empresa?.razonSocial ?? "",
    numeroCuenta: empresa?.numeroCuenta ?? "",
    cci: empresa?.cci ?? "",
    telefono: empresa?.telefono ?? "",
    instagram: empresa?.instagram ?? "",
    servicioPorDefecto: empresa?.servicioPorDefecto ?? "",
    tiempoEntrega: empresa?.tiempoEntrega ?? "",
    inicioProyecto: empresa?.inicioProyecto ?? "",
  };
}

export function EmpresaForm({ empresa }: { empresa: ConfiguracionEmpresa | null }) {
  const router = useRouter();
  const [valores, setValores] = useState(() => valoresIniciales(empresa));
  const [igvPorcentaje, setIgvPorcentaje] = useState(empresa?.igvPorcentaje ?? "18");
  const [igvIncluido, setIgvIncluido] = useState(empresa?.igvIncluido ?? false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const faltantes = CAMPOS.filter((campo) => !valores[campo.clave].trim());

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError(null);
    setGuardado(false);
    if (faltantes.length > 0) {
      setError("Completa todos los campos obligatorios.");
      return;
    }
    const porcentaje = Number(igvPorcentaje.replace(",", "."));
    if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
      setError("El porcentaje de IGV debe estar entre 0 y 100.");
      return;
    }
    iniciar(async () => {
      const resultado = await actionGuardarEmpresa({
        razonSocial: valores.razonSocial.trim(),
        numeroCuenta: valores.numeroCuenta.trim(),
        cci: valores.cci.trim(),
        telefono: valores.telefono.trim(),
        instagram: valores.instagram.trim(),
        servicioPorDefecto: valores.servicioPorDefecto.trim(),
        tiempoEntrega: valores.tiempoEntrega.trim(),
        inicioProyecto: valores.inicioProyecto.trim(),
        igvPorcentaje: porcentaje,
        igvIncluido,
      });
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudieron guardar los datos de la empresa.");
        return;
      }
      setGuardado(true);
      router.refresh();
    });
  }

  return (
    <form className={styles.pagina} onSubmit={enviar}>
      {!empresa && (
        <div className={styles.aviso} role="status">
          Todavía no hay datos de la empresa registrados. Sin ellos no se pueden emitir proformas ni confirmaciones.
        </div>
      )}
      {faltantes.length > 0 && (
        <div className={styles.aviso} role="status">
          Faltan por completar:
          <ul>
            {faltantes.map((campo) => (
              <li key={campo.clave}>{campo.etiqueta}</li>
            ))}
          </ul>
        </div>
      )}

      {GRUPOS.map((grupo) => (
        <section key={grupo.titulo} className={styles.tarjeta}>
          <h2 className={styles.tarjetaTitulo}>{grupo.titulo}</h2>
          <p className={styles.tarjetaAyuda}>{grupo.ayuda}</p>
          <div className={styles.rejilla}>
            {grupo.claves.map((clave) => {
              const campo = CAMPOS.find((item) => item.clave === clave)!;
              return (
                <div key={clave} className={`${styles.campo} ${valores[clave].trim() ? "" : styles.campoError}`}>
                  <label htmlFor={`empresa-${clave}`}>{campo.etiqueta} *</label>
                  <input
                    id={`empresa-${clave}`}
                    type="text"
                    maxLength={campo.maximo}
                    value={valores[clave]}
                    onChange={(evento) => setValores((actuales) => ({ ...actuales, [clave]: evento.target.value }))}
                    autoComplete="off"
                  />
                  {campo.ayuda && <span className={styles.ayuda}>{campo.ayuda}</span>}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className={styles.tarjeta}>
        <h2 className={styles.tarjetaTitulo}>IGV</h2>
        <p className={styles.tarjetaAyuda}>El documento menciona el IGV pero no lo suma: el total es siempre el subtotal.</p>
        <div className={styles.rejilla}>
          <div className={styles.campo}>
            <label htmlFor="empresa-igv">Porcentaje de IGV</label>
            <input
              id="empresa-igv"
              type="text"
              inputMode="decimal"
              value={igvPorcentaje}
              onChange={(evento) => setIgvPorcentaje(evento.target.value)}
            />
          </div>
          <label className={styles.casilla}>
            <input type="checkbox" checked={igvIncluido} onChange={(evento) => setIgvIncluido(evento.target.checked)} />
            Los precios ya incluyen el IGV
          </label>
        </div>
      </section>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {guardado && (
        <p className={styles.exito} role="status">
          Los datos de la empresa se guardaron correctamente.
        </p>
      )}

      <div className={styles.pie}>
        <span className={styles.modificada}>
          {empresa ? `Última modificación: ${new Date(empresa.modificadaEn).toLocaleString("es-PE")}` : "Sin modificaciones previas"}
        </span>
        <button type="submit" className={styles.guardar} disabled={pendiente}>
          {pendiente ? "Guardando..." : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
