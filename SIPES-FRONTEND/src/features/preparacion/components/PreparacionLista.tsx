"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Preparacion } from "../api/preparacion.api";
import { actionCrearPreparacion } from "../actions/preparacion.actions";

const etiquetas: Record<Preparacion["estado"], string> = {
  BORRADOR: "Borrador",
  PARA_REVISION: "En revisión",
  OBSERVADA: "Observada",
  APROBADA: "Aprobada",
  INVALIDADA: "Invalidada",
};

export function PreparacionLista({ pedidoId, items, puedeCrear }: { pedidoId: string; items: Preparacion[]; puedeCrear: boolean }) {
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const router = useRouter();
  const vigente = items.find((item) => item.estado !== "INVALIDADA");

  async function crear() {
    setOcupado(true);
    setError("");
    const resultado = await actionCrearPreparacion(pedidoId);
    setOcupado(false);
    if (!resultado.ok || !resultado.data?.id) {
      setError(resultado.error ?? "No se pudo crear la preparación.");
      return;
    }
    router.push(`/pedidos/${pedidoId}/preparacion/${resultado.data.id}`);
  }

  return <div className="space-y-4">
    {vigente ? <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Preparación del pedido</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">{etiquetas[vigente.estado]}</span>
      </div>
      <p className="mt-2 text-sm text-slate-600">{vigente.estado === "OBSERVADA" ? "Corrige las observaciones y vuelve a enviar esta preparación a Recepción." : "Consulta las partes y el estado de la preparación."}</p>
      <Link className="mt-4 inline-block rounded-lg bg-blue-700 px-4 py-2 font-medium text-white" href={`/pedidos/${pedidoId}/preparacion/${vigente.id}`}>Abrir preparación</Link>
    </section> : <section className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-600">Este pedido todavía no tiene una preparación vigente.</p>
      {puedeCrear && <button type="button" disabled={ocupado} onClick={crear} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-50">{ocupado ? "Creando..." : "Crear preparación"}</button>}
    </section>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>;
}