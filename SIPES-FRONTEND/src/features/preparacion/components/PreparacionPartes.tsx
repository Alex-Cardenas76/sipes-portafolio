"use client";

import { SelectorImagen } from "@/components/ui/SelectorImagen";

import { useState, type ReactNode } from "react";
import { ModalParte } from "./ModalParte";
import { ArchivosPreparacion } from "./ArchivosPreparacion";
import { ModalObservacion } from "./ModalObservacion";
import { PartesBanderola } from "./PartesBanderola";
import { ReferenciaPreparacion } from "./ReferenciaPreparacion";
import estilos from "./preparacion-partes.module.css";
import { ChevronDown, ClipboardList, Flag, Info, Layers3, Plus, Send, Shirt, UsersRound } from "lucide-react";
import { puede } from "@/lib/auth/permisos";
import type { PartePreparacion, Preparacion } from "../api/preparacion.api";
import {
  actionEliminarParte,
  actionGuardarParte,
  actionObservarPreparacion,
  actionPreparacion,
  actionVerificarParte,
} from "../actions/preparacion.actions";

export function PreparacionPartes({
  pedidoId,
  preparacion,
  rol,
  editable,
  previews,
  referenciaBanderolas,
}: {
  pedidoId: string;
  preparacion: Preparacion;
  rol: string | null | undefined;
  editable: boolean;
  previews: Record<string, string>;
  referenciaBanderolas?: ReactNode;
}) {
  const [observando, setObservando] = useState(false);
  const [pestana, setPestana] = useState<"partes" | "referencias" | "banderolas">("partes");
  const [referenciaAbierta, setReferenciaAbierta] = useState(false);
  const [modal, setModal] = useState<{
    titulo: string;
    tipo: "TELA" | "RIB";
    telaValorId: string | null;
    parte: PartePreparacion | null;
  } | null>(null);
  const [error, setError] = useState("");
  const [seccionError, setSeccionError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [revisionConfirmada, setRevisionConfirmada] = useState(false);
  const [enlacesPendientes, setEnlacesPendientes] = useState(false);
  const puedeEditar = editable && puede(rol, "preparacion.escribir") && ["BORRADOR", "OBSERVADA"].includes(preparacion.estado);
  const puedeRevisar = editable && puede(rol, "preparacion.revisar") && preparacion.estado === "PARA_REVISION";
  const telas = preparacion.telasPedido;
  const ultimoNumero = Math.max(0, ...preparacion.partes.map((parte) => parte.numero));
  const pendientesVerificar = preparacion.partesPendientesVerificacion;
  const banderolasIncompletas = preparacion.banderolas.filter((banderola) => !banderola.tieneReferencia || !banderola.parteTienePreview);
  const telasSinParte = telas.filter((tela) => !preparacion.partes.some((parte) => parte.tipo === "TELA" && parte.telaValorId === tela.id));
  const partesSinVista = preparacion.partes.filter((parte) => !parte.tienePreview);
  const faltantes = [
    ...(!preparacion.enlaceCorel ? ["Registra el enlace del proyecto CorelDRAW."] : []),
    ...(enlacesPendientes ? ["Guarda los cambios en los enlaces antes de enviar."] : []),
    ...(telas.length === 0 ? ["No hay telas detectadas en el pedido."] : []),
    ...telasSinParte.map((tela) => `Falta registrar una parte de la tela ${tela.etiqueta}.`),
    ...(partesSinVista.length > 0 ? [`Faltan vistas previas en ${partesSinVista.length} ${partesSinVista.length === 1 ? "parte" : "partes"}.`] : []),
    ...banderolasIncompletas.map((banderola) =>
      banderola.tieneReferencia
        ? `Falta la vista previa de la banderola ${banderola.numero}.`
        : `Falta la referencia de Recepción para la banderola ${banderola.numero}.`,
    ),
    ...(pendientesVerificar > 0 && !revisionConfirmada ? ["Confirma que revisaste las partes heredadas de la preparación anterior."] : []),
  ];
  const completas = faltantes.length === 0;

  async function guardar(parte: PartePreparacion | null, tipo: "TELA" | "RIB", telaValorId: string | null, form: FormData) {
    setSeccionError(parte ? null : (telaValorId ?? "rib"));
    const ancho = Number(form.get("anchoCm"));
    const largo = Number(form.get("largoCm"));
    const archivo = form.get("preview");
    if (!Number.isInteger(ancho) || ancho < 1 || !Number.isInteger(largo) || largo < 1) {
      setError("El ancho y el largo deben ser enteros positivos.");
      return;
    }
    if (archivo instanceof File && archivo.size && (archivo.size > 3 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(archivo.type))) {
      setError("La imagen debe ser PNG, JPG o WEBP de hasta 3 MB.");
      return;
    }
    form.set("tipo", tipo);
    if (telaValorId) form.set("telaValorId", telaValorId);
    else form.delete("telaValorId");
    form.delete("numero");
    if (!(archivo instanceof File) || !archivo.size) form.delete("preview");
    setOcupado(true);
    setError("");
    const resultado = await actionGuardarParte(pedidoId, preparacion.id, parte?.id ?? null, form);
    setOcupado(false);
    if (!resultado.ok) setError(resultado.error ?? "No se pudo guardar la parte.");
    else location.reload();
  }

  async function eliminar(id: string) {
    if (!confirm("¿Quitar esta parte de la preparación?")) return;
    setSeccionError(null);
    setOcupado(true);
    setError("");
    const resultado = await actionEliminarParte(pedidoId, preparacion.id, id);
    setOcupado(false);
    if (!resultado.ok) setError(resultado.error ?? "No se pudo quitar la parte.");
    else location.reload();
  }

  async function verificar(parteId: string) {
    setSeccionError(null);
    setOcupado(true);
    setError("");
    const resultado = await actionVerificarParte(pedidoId, preparacion.id, parteId);
    setOcupado(false);
    if (!resultado.ok) setError(resultado.error ?? "No se pudo verificar la parte.");
    else location.reload();
  }

  async function cambiar(accion: "enviar-revision" | "aprobar") {
    setSeccionError(null);
    setOcupado(true);
    setError("");
    const cuerpo = accion === "enviar-revision" && pendientesVerificar > 0 ? { confirmaRevisionPartes: true } : {};
    const resultado = await actionPreparacion(pedidoId, preparacion.id, accion, cuerpo);
    setOcupado(false);
    if (!resultado.ok) setError(resultado.error ?? "No se pudo actualizar la preparación.");
    else location.reload();
  }

  async function observar(form: FormData) {
    setSeccionError(null);
    const comentario = String(form.get("comentario") ?? "").trim();
    if (!comentario) {
      setError("Escribe el motivo de la observación.");
      return;
    }
    setOcupado(true);
    setError("");
    const resultado = await actionObservarPreparacion(pedidoId, preparacion.id, comentario);
    setOcupado(false);
    if (!resultado.ok) setError(resultado.error ?? "No se pudo observar la preparación.");
    else location.reload();
  }

  function seccion(titulo: string, descripcion: string, tipo: "TELA" | "RIB", telaValorId: string | null) {
    const partes = preparacion.partes.filter((parte) => parte.tipo === tipo && parte.telaValorId === telaValorId);
    const total =
      tipo === "RIB"
        ? preparacion.resumenPartes.largoRibCm
        : (preparacion.resumenPartes.telas.find((tela) => tela.telaValorId === telaValorId)?.largoTotalCm ?? 0);
    const Icono = tipo === "RIB" ? Layers3 : Shirt;
    return (
      <details open key={telaValorId ?? "rib"} className={estilos.seccionParte}>
        <summary className={estilos.acordeonCabecera}>
          <div className="flex items-center gap-3">
            <Icono size={24} className="shrink-0 text-blue-600" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">{titulo}</h2>
              <p className="text-xs text-slate-500">{descripcion}</p>
            </div>
          </div>
          <span className={estilos.acordeonResumen}>
            <span className="rounded-full bg-slate-200/70 px-3 py-1 text-xs font-semibold text-slate-700">
              {partes.length} {partes.length === 1 ? "parte registrada" : "partes registradas"} · {total} cm
            </span>
            <ChevronDown size={20} className={estilos.chevron} aria-hidden="true" />
          </span>
        </summary>
        {puedeEditar && (
          <form
            className={estilos.formularioParte}
            onSubmit={(evento) => {
              evento.preventDefault();
              void guardar(null, tipo, telaValorId, new FormData(evento.currentTarget));
            }}
          >
            <label>
              Ancho (cm)
              <input name="anchoCm" type="number" min="1" required placeholder="Ej: 178" />
            </label>
            <label>
              Largo (cm)
              <input name="largoCm" type="number" min="1" required placeholder="Ej: 548" />
            </label>
            <SelectorImagen etiqueta="Vista previa" textoBoton="Elegir imagen" vistaLateral name="preview" limiteMb={3} deshabilitado={ocupado} />
            <button type="submit" disabled={ocupado} className={estilos.botonAgregar}>
              <Plus size={17} aria-hidden="true" />
              {ocupado ? "Guardando..." : "Agregar parte"}
            </button>
            {error && seccionError === (telaValorId ?? "rib") && (
              <p role="alert" className={estilos.errorFormulario}>
                {error}
              </p>
            )}
          </form>
        )}
        {partes.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Todavía no hay partes registradas.</p>
        ) : (
          <div className={estilos.listaPartes}>
            {partes.map((parte) => (
              <article key={parte.id} className={estilos.filaParte}>
                <div className={estilos.datosParte}>
                  <strong>Parte {parte.numero}</strong>
                  <span>
                    Ancho: <b>{parte.anchoCm} cm</b>
                  </span>
                  <span>
                    Largo: <b>{parte.largoCm} cm</b>
                  </span>
                  <span className={parte.tienePreview ? estilos.previewLista : estilos.previewPendiente}>
                    {parte.tienePreview ? "Vista previa guardada" : "Falta vista previa"}
                  </span>
                  {parte.heredada && <span className={estilos.previewLista}>Heredada</span>}
                  {parte.pendienteVerificacion && <span className={estilos.previewPendiente}>Pendiente de verificar</span>}
                </div>
                <div className={estilos.accionesFila}>
                  {previews[parte.id] && (
                    <a className={estilos.botonVista} href={previews[parte.id]} target="_blank" rel="noopener noreferrer">
                      Ver vista previa
                    </a>
                  )}
                  {puedeEditar && (
                    <>
                      {parte.pendienteVerificacion && (
                        <button type="button" disabled={ocupado} onClick={() => verificar(parte.id)} className={estilos.botonEditar}>
                          Verificar
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => {
                          setError("");
                          setModal({ titulo, tipo, telaValorId, parte });
                        }}
                        className={estilos.botonEditar}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={ocupado || parte.numero !== ultimoNumero}
                        title={parte.numero !== ultimoNumero ? "Solo se puede eliminar la última parte de toda la preparación." : undefined}
                        onClick={() => eliminar(parte.id)}
                        className={estilos.botonEliminar}
                      >
                        Eliminar
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </details>
    );
  }

  const totalPartes = preparacion.partes.length;
  const totalLargo = preparacion.partes.reduce((total, parte) => total + parte.largoCm, 0);
  const tabClass = (activa: boolean) => `${estilos.pestana} ${activa ? estilos.pestanaActiva : ""}`;

  return (
    <div className={estilos.vista}>
      <header className={estilos.cabeceraVista}>
        <div className={estilos.identidadVista}>
          <span className={estilos.iconoVista}>
            <Layers3 size={26} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Preparación del pedido</h1>
            <p className="mt-1 text-sm text-slate-600">
              Lista V{preparacion.cierreLista.numero} · Diseño V{preparacion.cierreDiseno.numero}. Registra las partes y sus vistas previas
              para revisión.
            </p>
          </div>
        </div>
        <span className={estilos.estadoVista}>
          {preparacion.estado.replaceAll("_", " ")}
        </span>
      </header>
      {preparacion.estado === "OBSERVADA" && (
        <p className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-4">
          <strong>Observación de Recepción:</strong> {preparacion.comentarioRevision}
        </p>
      )}
      {preparacion.heredaDeId && puedeEditar && pendientesVerificar > 0 && (
        <section className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-4 text-sm text-amber-900">
          <p>
            <strong>Partes heredadas:</strong> esta preparación conserva {pendientesVerificar} {pendientesVerificar === 1 ? "parte" : "partes"} de la anterior.
            Verifícalas o corrígelas antes de enviar a Recepción; la aprobación anterior no se recupera.
          </p>
          <label className="mt-3 flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={revisionConfirmada} onChange={(evento) => setRevisionConfirmada(evento.target.checked)} />
            Revisé todas las partes heredadas
          </label>
        </section>
      )}
      {preparacion.cortes.length > 0 && (
        <section className={estilos.cortes}>
          <h2 className="text-sm font-bold text-slate-900">Cortes de la versión aceptada</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {preparacion.cortes.map((corte) => (
              <li key={corte.codigo} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span>{corte.etiqueta}</span>
                <span>
                  {corte.prendas} {corte.prendas === 1 ? "prenda" : "prendas"}
                  {corte.excepciones > 0 ? ` · ${corte.excepciones} ${corte.excepciones === 1 ? "excepción" : "excepciones"}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {preparacion.estado === "INVALIDADA" && (
        <p className="rounded-xl bg-amber-50 p-4">La reapertura de Lista o Diseño invalidó esta preparación.</p>
      )}
      <div className={estilos.pestanasPrep} aria-label="Secciones de preparación">
        <button
          type="button"
          aria-pressed={pestana === "partes"}
          onClick={() => setPestana("partes")}
          className={tabClass(pestana === "partes")}
        >
          <Layers3 className="shrink-0" size={24} aria-hidden="true" />
          <span>
            <strong className="block text-sm">Partes de impresión</strong>
            <span className="text-xs">Telas y RIB</span>
          </span>
        </button>
        <button
          type="button"
          aria-pressed={pestana === "referencias"}
          onClick={() => {
            setPestana("referencias");
            setReferenciaAbierta(true);
          }}
          className={tabClass(pestana === "referencias")}
        >
          <UsersRound className="shrink-0" size={24} aria-hidden="true" />
          <span>
            <strong className="block text-sm">Participantes y prendas</strong>
            <span className="text-xs">Versión cerrada de Lista y Diseño</span>
          </span>
        </button>
        {preparacion.banderolas.length > 0 && (
          <button type="button" aria-pressed={pestana === "banderolas"} onClick={() => setPestana("banderolas")} className={tabClass(pestana === "banderolas")}>
            <Flag size={24} aria-hidden="true" />
            <span><strong>Banderolas</strong><span>Referencia del cliente</span></span>
          </button>
        )}
      </div>
      {error && !modal && !observando && !seccionError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {observando && (
        <ModalObservacion
          ocupado={ocupado}
          error={error}
          cerrar={() => {
            if (!ocupado) {
              setObservando(false);
              setError("");
            }
          }}
          enviar={observar}
        />
      )}
      {modal && (
        <ModalParte
          titulo={modal.titulo}
          parte={modal.parte}
          ocupado={ocupado}
          error={error}
          cerrar={() => {
            if (!ocupado) {
              setModal(null);
              setError("");
            }
          }}
          guardar={(form) => guardar(modal.parte, modal.tipo, modal.telaValorId, form)}
        />
      )}
      <div hidden={pestana !== "partes"} className={estilos.cuerpo}>
        <div className={estilos.principal}>
          <ArchivosPreparacion
            pedidoId={pedidoId}
            preparacion={preparacion}
            editable={puedeEditar}
            verCorel={puede(rol, "preparacion.escribir") || puede(rol, "preparacion.revisar")}
            verZip={puede(rol, "preparacion.escribir") || rol === "OPERARIO_PRODUCCION"}
            cambiosPendientes={setEnlacesPendientes}
          />
          {puedeEditar && (
            <p className={estilos.ayudaEliminacion}>
              Puedes editar cualquier parte. Para eliminar, empieza por la última parte de toda la preparación, incluidas las telas y RIB.
            </p>
          )}
          {telas.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              No se detectaron telas en las prendas del pedido. Revisa la configuración de los diseños y las excepciones de la lista.
            </p>
          )}
          {telas.map((tela) => seccion(tela.etiqueta, "Partes de esta tela", "TELA", tela.id))}
          {seccion("RIB", "Partes independientes de las telas principales", "RIB", null)}
          <PartesBanderola pedidoId={pedidoId} preparacion={preparacion} puedeEditar={puedeEditar} />
        </div>
        <aside className={estilos.lateral} aria-label="Resumen y acciones de la preparación">
          <div className={estilos.indicaciones}>
            <Info size={20} className="shrink-0 text-blue-600" aria-hidden="true" />
            <div className="flex-1">
              <p>Para enviar a revisión, guarda el enlace de CorelDRAW, registra al menos una parte por tela y agrega una vista previa a cada parte.</p>
              {puedeEditar && faltantes.length > 0 && (
                <ul className="mt-2 list-disc pl-5">
                  {faltantes.map((texto) => (
                    <li key={texto}>{texto}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className={estilos.resumenAcciones}>
            <div className={estilos.resumenTotal}>
              <ClipboardList size={22} className="text-blue-600" aria-hidden="true" />
              <span>
                <strong>{totalPartes}</strong> partes · <strong>{totalLargo} cm</strong> de largo total, incluido RIB
              </span>
            </div>
            {puedeEditar && (
              <button
                type="button"
                disabled={!completas || ocupado}
                onClick={() => cambiar("enviar-revision")}
                className={estilos.botonEnviar}
              >
                <Send size={17} aria-hidden="true" />
                Enviar a Recepción
              </button>
            )}
          </div>
          {puedeRevisar && (
            <section className={estilos.revision}>
              <div>
                <h2>Revisión de preparación</h2>
                <p>Revisa las partes y sus vistas previas. Si necesitan cambios, explica qué debe corregir Diseño.</p>
              </div>
              <div className={estilos.accionesRevision}>
                <button
                  type="button"
                  disabled={ocupado}
                  className={estilos.botonObservar}
                  onClick={() => {
                    setError("");
                    setSeccionError(null);
                    setObservando(true);
                  }}
                >
                  Solicitar corrección
                </button>
                <button type="button" disabled={ocupado} className={estilos.botonAprobar} onClick={() => cambiar("aprobar")}>
                  Aprobar preparación
                </button>
              </div>
            </section>
          )}
        </aside>
      </div>
      <div hidden={pestana !== "referencias"}>{referenciaAbierta && <ReferenciaPreparacion preparacionId={preparacion.id} />}</div>
      <div hidden={pestana !== "banderolas"} className={estilos.principal}>
        {referenciaBanderolas}
      </div>
    </div>
  );
}
