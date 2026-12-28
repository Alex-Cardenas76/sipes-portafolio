"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, ExternalLink, Image as ImageIcon } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { actionMockupsPreparacion, actionReferenciaPreparacion } from "../actions/preparacion.actions";
import type { FilaReferencia, ReferenciaPreparacion as Referencia } from "../api/preparacion.api";
import { etiquetaGenero, etiquetaTipoPrenda, opcionesDe, SIN_DATO, tallaDe, texto, TODOS } from "../utils/referencia";
import estilos from "./preparacion-partes.module.css";

interface ReferenciaPreparacionProps {
  preparacionId: string;
}

type Estado = { fase: "cargando" } | { fase: "error"; mensaje: string } | { fase: "listo"; referencia: Referencia };

const disenoDe = (fila: FilaReferencia) => texto(fila.disenoNombre);
const tipoDe = (fila: FilaReferencia) => fila.tipoPrenda ?? SIN_DATO;

export function ReferenciaPreparacion({ preparacionId }: ReferenciaPreparacionProps) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>({ fase: "cargando" });
  const [grupoElegido, setGrupoElegido] = useState<string>();
  const [diseno, setDiseno] = useState(TODOS);
  const [talla, setTalla] = useState(TODOS);
  const [tipo, setTipo] = useState(TODOS);
  const [mockups, setMockups] = useState<Awaited<ReturnType<typeof actionMockupsPreparacion>> | null>(null);

  useEffect(() => {
    let vigente = true;
    actionMockupsPreparacion(preparacionId).then((resultado) => { if (vigente) setMockups(resultado); });
    actionReferenciaPreparacion(preparacionId).then((resultado) => {
      if (!vigente) return;
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok || !resultado.data) {
        setEstado({ fase: "error", mensaje: resultado.error ?? "No se pudo cargar la lista de referencia." });
        return;
      }
      setEstado({ fase: "listo", referencia: resultado.data });
    });
    return () => {
      vigente = false;
    };
  }, [preparacionId, router]);

  const filas = useMemo(() => (estado.fase === "listo" ? estado.referencia.filas : []), [estado]);
  const grupos = useMemo(() => filasPorGrupo(filas), [filas]);
  const grupo = grupoElegido && grupos.has(grupoElegido) ? grupoElegido : grupos.keys().next().value;
  const verTodos = grupoElegido === "" && grupos.size > 1;
  const filasDelGrupo = verTodos ? filas : grupos.get(grupo ?? "") ?? [];
  const visibles = filasDelGrupo.filter(
    (fila) => (diseno === TODOS || disenoDe(fila) === diseno) && (talla === TODOS || tallaDe(fila) === talla) && (tipo === TODOS || tipoDe(fila) === tipo),
  );

  return (
    <div className={estilos.referenciasContenido}>
    <section className={estilos.mockupsReferencia}>
      <div className={estilos.mockupsCabecera}>
        <h2>Mockups aprobados</h2>
        <p>Consulta y descarga los diseños de referencia para esta preparación.</p>
      </div>
      {!mockups && <p>Cargando mockups...</p>}
      {mockups && !mockups.ok && <p role="alert">{mockups.error ?? "No se pudieron cargar los mockups."}</p>}
      {mockups?.ok && mockups.data && !mockups.data.disponible && <p>Los mockups de este cierre ya no están disponibles para consultar desde aquí.</p>}
      {mockups?.ok && mockups.data?.disponible && mockups.data.mockups.length === 0 && <p>No hay mockups aprobados disponibles.</p>}
      {mockups?.ok && mockups.data?.disponible && mockups.data.mockups.length > 0 && (
        <div className={estilos.mockupsLista}>
          {mockups.data.mockups.map((mockup) => (
            <article className={estilos.mockupTarjeta} key={mockup.id}>
              {mockup.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={estilos.mockupImagen} src={mockup.url} alt={`Mockup ${mockup.nombre}, versión ${mockup.numero}`} />
              ) : <div className={estilos.mockupSinImagen}>Imagen no disponible</div>}
              <div className={estilos.mockupDatos}>
                <strong>{mockup.nombre}</strong>
                <span>Versión {mockup.numero} · Aprobada</span>
                {mockup.url && <div className={estilos.mockupAcciones}>
                  <a href={mockup.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Ver imagen</a>
                  <a href={`/preparaciones/${encodeURIComponent(preparacionId)}/mockups/${encodeURIComponent(mockup.id)}`}><Download size={14} /> Descargar</a>
                </div>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
    <section className={estilos.referencia}>
      <div className="mb-4 flex items-start gap-3">
        <ImageIcon size={22} className="text-blue-600" aria-hidden="true" />
        <div>
          <h2 className="font-bold text-slate-900">Participantes y prendas de referencia</h2>
          <p className="text-sm text-slate-500">
            {estado.fase === "listo"
              ? `Datos de Lista V${estado.referencia.cierreLista.numero} · Diseño V${estado.referencia.cierreDiseno.numero}.`
              : "Datos de la versión cerrada de Lista y Diseño de esta preparación."}
          </p>
        </div>
      </div>

      {estado.fase === "cargando" && <p className="text-sm text-slate-500">Cargando la lista de referencia...</p>}
      {estado.fase === "error" && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {estado.mensaje}
        </p>
      )}

      {estado.fase === "listo" && (
        <>
          {estado.referencia.fuente === "EN_CURSO" && (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Esta versión todavía no tiene una aceptación registrada del cliente.
            </p>
          )}

          {filas.length === 0 ? (
            <p className="text-sm text-slate-500">No hay prendas de referencia disponibles.</p>
          ) : (
            <>
              {grupos.size === 1 && <h3 className={estilos.nombreGrupoReferencia}>{grupo}</h3>}
              <div className={estilos.filtrosReferencia}>
                {grupos.size > 1 && (
                  <label>
                    Grupo
                    <Select
                      value={verTodos ? "" : grupo}
                      onChange={(nombre) => {
                        setGrupoElegido(nombre);
                        setDiseno(TODOS);
                        setTalla(TODOS);
                        setTipo(TODOS);
                      }}
                      options={[
                        ...Array.from(grupos, ([nombre, prendas]) => ({ value: nombre, label: nombre + " (" + prendas.length + ")" })),
                        { value: "", label: "Todos los grupos (" + filas.length + ")" },
                      ]}
                      aria-label="Filtrar por grupo"
                    />
                  </label>
                )}
                <label className="grid gap-1 text-xs font-semibold text-slate-600">
                  Diseño
                  <Select value={diseno} onChange={setDiseno} options={opcionesDe(filasDelGrupo, disenoDe)} aria-label="Filtrar por diseño" />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-slate-600">
                  Talla
                  <Select value={talla} onChange={setTalla} options={opcionesDe(filasDelGrupo, tallaDe)} aria-label="Filtrar por talla" />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-slate-600">
                  Tipo de prenda
                  <Select
                    value={tipo}
                    onChange={setTipo}
                    options={opcionesDe(filasDelGrupo, tipoDe, (valor) => etiquetaTipoPrenda(valor === SIN_DATO ? null : valor))}
                    aria-label="Filtrar por tipo de prenda"
                  />
                </label>
              </div>
              <p className="mb-2 text-xs text-slate-500">
                {visibles.length} de {filasDelGrupo.length} prendas
              </p>
              {visibles.length === 0 ? (
                <p className="text-sm text-slate-500">No hay prendas que coincidan con los filtros.</p>
              ) : verTodos ? (
                <div className={estilos.gruposReferencia}>
                  {Array.from(filasPorGrupo(visibles), ([nombre, prendas]) => (
                    <details className={estilos.grupoReferencia} key={nombre}>
                      <summary>
                        <span>{nombre}</span>
                        <small>{cantidadPrendas(prendas.length)}</small>
                        <ChevronDown size={16} aria-hidden="true" />
                      </summary>
                      <TablaReferencia filas={prendas} />
                    </details>
                  ))}
                </div>
              ) : <TablaReferencia filas={visibles} />}
            </>
          )}
        </>
      )}
    </section>
    </div>
  );
}

function filasPorGrupo(filas: FilaReferencia[]) {
  const grupos = new Map<string, FilaReferencia[]>();
  for (const fila of filas) {
    const nombre = fila.grupoNombre ?? "Grupo sin nombre";
    const prendas = grupos.get(nombre);
    if (prendas) prendas.push(fila);
    else grupos.set(nombre, [fila]);
  }
  return grupos;
}

function cantidadPrendas(cantidad: number) {
  return `${cantidad} ${cantidad === 1 ? "prenda" : "prendas"}`;
}

function TablaReferencia({ filas }: { filas: FilaReferencia[] }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full min-w-[900px] text-left text-sm ${estilos.tablaApilable}`}>
        <thead>
          <tr className="border-b bg-slate-50 text-slate-600">
            <th className="p-3">Participante</th>
            <th className="p-3">Producto y diseño</th>
            <th className="p-3">Talla</th>
            <th className="p-3">Número / nombre</th>
            <th className="p-3">Género</th>
            <th className="p-3">Tela</th>
            <th className="p-3">Corte</th>
            <th className="p-3">Tipo de prenda</th>
            <th className="p-3">Observaciones</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, indice) => (
            <tr key={indice} className={`border-b border-slate-100 ${fila.corteEsExcepcion ? "bg-amber-50" : ""}`}>
              <td className="p-3" data-label="Participante">
                {texto(fila.participanteNombre)}
              </td>
              <td className="p-3" data-label="Producto y diseño">
                {texto(fila.productoNombre)}
                <br />
                <span className="text-slate-500">{texto(fila.disenoNombre)}</span>
              </td>
              <td className="p-3" data-label="Talla">
                {tallaDe(fila)}
              </td>
              <td className="p-3" data-label="Número / nombre">
                {texto(fila.numero)} · {texto(fila.nombreEnPrenda)}
                {fila.esArquero && <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Arquero</span>}
              </td>
              <td className="p-3" data-label="Género">
                {etiquetaGenero(fila.genero)}
              </td>
              <td className="p-3" data-label="Tela">
                <span className={fila.telaEsExcepcion ? "font-semibold text-amber-800" : undefined}>{texto(fila.tela)}</span>
                {fila.telaEsExcepcion && <span className="block text-xs text-amber-700">Excepción</span>}
                {fila.telaShort && (
                  <span className={fila.telaShortEsExcepcion ? "block font-semibold text-amber-800" : "block text-slate-500"}>
                    Short: {fila.telaShort}{fila.telaShortEsExcepcion && " (excepción)"}
                  </span>
                )}
              </td>
              <td className="p-3" data-label="Corte">
                <span className={fila.corteEsExcepcion ? "font-semibold text-amber-800" : undefined}>{texto(fila.corte)}</span>
                {fila.corteEsExcepcion && <span className="block text-xs text-amber-700">Excepción de la prenda</span>}
              </td>
              <td className="p-3" data-label="Tipo de prenda">
                {etiquetaTipoPrenda(fila.tipoPrenda)}
              </td>
              <td className="p-3" data-label="Observaciones">
                {texto(fila.observaciones)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
