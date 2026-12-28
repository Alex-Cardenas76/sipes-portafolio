"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { actionCuenta } from "../actions/cuenta.actions";
import type { ModoCuenta } from "../types/cuenta";
import { LARGO_MAXIMO_CONTRASENA, LARGO_MINIMO_CONTRASENA } from "@/features/usuarios/utils/contrasena";
import styles from "./login.module.css";

const textos = {
  activar: {
    titulo: "Activa tu cuenta",
    detalle: "Crea la contraseña con la que ingresarás a SIPES.",
    boton: "Activar cuenta",
    exito: "Tu cuenta está activa. Ya puedes iniciar sesión.",
  },
  recuperar: {
    titulo: "Recupera tu contraseña",
    detalle: "Ingresa el correo verificado de tu cuenta. Si aún no lo verificaste, pide a Administración que te envíe el enlace de verificación.",
    boton: "Solicitar enlace",
    exito: "Si el correo corresponde a una cuenta activa y verificada, recibirás un enlace para restablecer tu contraseña. Revisa también la carpeta Spam.",
  },
  restablecer: {
    titulo: "Restablece tu contraseña",
    detalle: "Elige una nueva contraseña para ingresar a SIPES.",
    boton: "Guardar contraseña",
    exito: "Tu contraseña se actualizó. Ya puedes iniciar sesión con la nueva.",
  },
  verificar: {
    titulo: "Verifica tu correo",
    detalle: "Confirma que tienes acceso a la dirección donde recibiste el enlace.",
    boton: "Verificar correo",
    exito: "Tu correo está verificado. Usa la dirección confirmada para iniciar sesión.",
  },
} satisfies Record<ModoCuenta, Record<string, string>>;

function suscribirFragmento(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function leerToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
}

export function CuentaForm({ modo }: { modo: ModoCuenta }) {
  const token = useSyncExternalStore(suscribirFragmento, leerToken, () => null);
  const [estado, setEstado] = useState<"inicial" | "enviando" | "completo">("inicial");
  const [error, setError] = useState<string>();
  const texto = textos[modo];
  const solicitaCorreo = modo === "recuperar";
  const pideClave = modo === "activar" || modo === "restablecer";
  const enlaceValido = token !== null && /^[a-f0-9]{64}$/.test(token);
  const procesando = estado === "enviando";

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (procesando || (!solicitaCorreo && !enlaceValido)) return;
    setError(undefined);
    setEstado("enviando");
    const datos = new FormData(event.currentTarget);
    if (!solicitaCorreo && token) datos.set("token", token);
    try {
      const resultado = await actionCuenta(modo, datos);
      if (resultado.ok) {
        setEstado("completo");
        if (!solicitaCorreo) window.history.replaceState(null, "", window.location.pathname);
        return;
      }
      setError(resultado.mensaje ?? "No se pudo completar la solicitud.");
    } catch {
      setError("No pudimos conectarnos con el servidor. Inténtalo de nuevo.");
    }
    setEstado("inicial");
  }

  return (
    <div className={styles.wrapper}>
      <section className={styles.card}>
        <div className={styles.brand}>
          <Image src="/logo.png" alt="Sublitex" width={210} height={40} style={{ height: "40px", width: "auto" }} />
        </div>
        <h1 className={styles.accountTitle}>{texto.titulo}</h1>
        {estado === "completo" ? (
          <p role="status" className={styles.accountStatus}>{texto.exito}</p>
        ) : !solicitaCorreo && !enlaceValido ? (
          <p className={styles.accountStatus} role="status">
            {token === null ? "Comprobando el enlace…" : "El enlace está incompleto. Abre el enlace del correo."}
          </p>
        ) : (
          <form method="post" onSubmit={enviar}>
            <p className={styles.subtitle}>{texto.detalle}</p>
            {solicitaCorreo && (
              <div className={styles.field}>
                <label className={styles.label} htmlFor="cuenta-email">Correo electrónico</label>
                <input className={styles.input} id="cuenta-email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={procesando} />
              </div>
            )}
            {pideClave && (
              <>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="cuenta-password">Nueva contraseña</label>
                  <input className={styles.input} id="cuenta-password" name="password" type="password" autoComplete="new-password" minLength={LARGO_MINIMO_CONTRASENA} maxLength={LARGO_MAXIMO_CONTRASENA} aria-describedby="cuenta-clave-minima" required disabled={procesando} />
                  <small id="cuenta-clave-minima">Mínimo {LARGO_MINIMO_CONTRASENA} caracteres.</small>
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="cuenta-confirmacion">Confirma la contraseña</label>
                  <input className={styles.input} id="cuenta-confirmacion" name="confirmacion" type="password" autoComplete="new-password" required disabled={procesando} />
                </div>
              </>
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={styles.submit} type="submit" disabled={procesando || token === null}>
              {procesando ? "Procesando…" : texto.boton}
            </button>
          </form>
        )}
        {modo === "restablecer" && estado !== "completo" && (
          <Link className={styles.accountLink} href="/recuperar-contrasena">Solicitar otro enlace</Link>
        )}
        <Link className={styles.accountLink} href="/login">Volver al inicio de sesión</Link>
      </section>
    </div>
  );
}
