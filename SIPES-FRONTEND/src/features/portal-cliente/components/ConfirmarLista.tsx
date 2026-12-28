"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";
import { actionConfirmarLista } from "../actions/portal.actions";
import { DialogoPortal } from "./DialogoPortal";
import { datosCompletos, pendientesPersona, type Grupo } from "./portalUtil";
import estilos from "./portalLista.module.css";

const MAXIMO_VISIBLES = 8;

export function ConfirmarLista({ token, grupos }: { token: string; grupos: Grupo[] }) {
  const [error, setError] = useState("");
  const [incumplimientos, setIncumplimientos] = useState<string[]>([]);
  const [revisando, setRevisando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [pendiente, iniciarTransicion] = useTransition();

  const pendientes = grupos.flatMap((grupo) =>
    grupo.participantes.filter((persona) => !datosCompletos(persona, grupo.cortePorPrenda)).map((persona) => ({
      id: persona.id,
      grupo: grupo.nombre,
      nombre: persona.nombrePersona,
      detalle: pendientesPersona(persona, grupo.cortePorPrenda),
    })),
  );
  const totalPersonas = grupos.reduce((total, grupo) => total + grupo.participantes.length, 0);

  function confirmar() {
    setError("");
    setIncumplimientos([]);
    iniciarTransicion(async () => {
      const resultado = await actionConfirmarLista(token);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo confirmar la lista.");
        setIncumplimientos(resultado.incumplimientos ?? []);
      }
      else {
        setConfirmado(true);
        setRevisando(false);
      }
    });
  }

  if (confirmado) {
    return (
      <p role="status" className={estilos.confirmada}>
        <CheckCircle2 size={20} aria-hidden="true" /> La lista fue confirmada. Ya no puedes realizar más cambios.
      </p>
    );
  }

  return (
    <section className={estilos.confirmar}>
      <div className={estilos.confirmarTexto}>
        <h2><ClipboardCheck size={20} aria-hidden="true" /> ¿Ya revisaste la lista?</h2>
        <p>
          {pendientes.length === 0
            ? `Las ${totalPersonas} personas tienen sus datos completos. Cuando estés listo, confirma la lista.`
            : `Faltan datos de ${pendientes.length} ${pendientes.length === 1 ? "persona" : "personas"}. Puedes confirmar igualmente, pero después no podrás editar.`}
        </p>
        <p>Comprueba los datos de cada grupo antes de confirmar.</p>
      </div>
      <button type="button" className={estilos.botonPrimario} onClick={() => { setError(""); setIncumplimientos([]); setRevisando(true); }}>
        Revisar y confirmar lista
      </button>

      {revisando && (
        <DialogoPortal titulo="Revisa tu lista" textoConfirmar="Confirmar lista" textoCancelar="Volver a revisar" pendiente={pendiente} onConfirmar={confirmar} onCerrar={() => setRevisando(false)}>
          <p>Revisa nombres, números, tallas y diseños. Después de confirmar no podrás realizar más cambios con este enlace.</p>
          {pendientes.length > 0 && (
            <div className={estilos.pendientes}>
              <p><AlertTriangle size={16} aria-hidden="true" /> Aún hay datos por completar:</p>
              <ul>
                {pendientes.slice(0, MAXIMO_VISIBLES).map((item) => (
                  <li key={item.id}>
                    <strong>{item.nombre}</strong> <span>({item.grupo})</span> — {item.detalle}
                  </li>
                ))}
              </ul>
              {pendientes.length > MAXIMO_VISIBLES && <p>y {pendientes.length - MAXIMO_VISIBLES} más.</p>}
            </div>
          )}
          {error && (
            <div role="alert" className={estilos.error}>
              <p style={{ margin: 0 }}>{error}</p>
              {incumplimientos.length > 0 && (
                <ul style={{ margin: "6px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
                  {incumplimientos.map((texto) => <li key={texto}>{texto}</li>)}
                </ul>
              )}
            </div>
          )}
        </DialogoPortal>
      )}
    </section>
  );
}
