"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  Save,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import type { AtributoCatalogo, TallaCatalogo, UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import {
  actionActualizarParticipante,
  actionActualizarPrenda,
  actionCrearParticipante,
  actionCrearPrenda,
  actionEliminarParticipante,
  actionEliminarPrenda,
  actionListarDisenos,
  actionObtenerImagenMockup,
} from "../actions/portal.actions";
import type { DisenoPortal } from "../api/portal.api";
import { CamposPrenda } from "./CamposPrenda";
import { DialogoPortal } from "./DialogoPortal";
import { PersonalizacionesPrenda, type PendientesPrenda } from "./PersonalizacionesPrenda";
import { CODIGO_ATRIBUTO_CORTE, opcionesCorte } from "@/lib/catalogos/corteGrupo";
import { datosCompletos, datosPrendaDeForm, faltantesPrenda, pendientesPersona, type Grupo, type Participante } from "./portalUtil";
import estilos from "./portalLista.module.css";

interface PortalParticipantesProps {
  token: string;
  grupos: Grupo[];
  tallas: TallaCatalogo[];
  disenos: DisenoPortal[];
  ubicaciones: UbicacionPersonalizacionCatalogo[];
  atributos: AtributoCatalogo[];
  errorDisenos: boolean;
  errorTallas: boolean;
}

type Seleccion = { tipo: "nueva"; clave: number } | { tipo: "persona"; id: string } | null;
type Eliminacion = { tipo: "persona"; id: string; nombre: string } | { tipo: "prenda"; id: string; nombre: string } | null;

const NUMERO_BUSCADOR = 6;

const INTERVALO_DISENOS_MS = 45_000;
const firmaDisenos = (lista: DisenoPortal[]) =>
  lista
    .map((diseno) => diseno.id + ":" + (diseno.versionAprobadaId ?? ""))
    .sort()
    .join("|");

export function PortalParticipantes({
  token,
  grupos,
  tallas,
  disenos: disenosServidor,
  ubicaciones,
  atributos,
  errorDisenos: errorServidor,
  errorTallas,
}: PortalParticipantesProps) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [imagen, setImagen] = useState<string | null>(null);
  const [grupoId, setGrupoId] = useState<string | null>(grupos[0]?.id ?? null);
  const [seleccion, setSeleccion] = useState<Seleccion>(null);
  const [prendaActiva, setPrendaActiva] = useState<string | null>(null); // id de prenda o "nueva"
  const [busqueda, setBusqueda] = useState("");
  const [eliminar, setEliminar] = useState<Eliminacion>(null);
  const contadorNuevas = useRef(0);
  // Diseños que se vuelven a pedir solos para reflejar aprobaciones hechas mientras el cliente tiene la página abierta.
  const [vivos, setVivos] = useState<{ base: DisenoPortal[]; lista: DisenoPortal[] } | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [novedad, setNovedad] = useState("");
  const firmaActual = useRef(firmaDisenos(disenosServidor));
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Detalles adicionales y cambios especiales escritos pero sin agregar: se guardan junto con la prenda.
  const pendientesRef = useRef<PendientesPrenda | null>(null);
  const registrarPendientes = useCallback((pendientes: PendientesPrenda | null) => {
    pendientesRef.current = pendientes;
  }, []);

  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current);
    },
    [],
  );

  async function actualizarDisenos(avisar: boolean) {
    setActualizando(true);
    try {
      const resultado = await actionListarDisenos(token);
      if (!resultado.ok || !resultado.data) return;
      const firma = firmaDisenos(resultado.data);
      if (firma !== firmaActual.current) {
        if (avisar) setNovedad("Hay cambios en los diseños disponibles. Ya puedes elegirlos.");
        firmaActual.current = firma;
      }
      setVivos({ base: disenosServidor, lista: resultado.data });
    } finally {
      setActualizando(false);
    }
  }

  useEffect(() => {
    if (!novedad) return;
    const id = setTimeout(() => setNovedad(""), 8000);
    return () => clearTimeout(id);
  }, [novedad]);

  // Actualización automática: cada 45 s con la pestaña visible y al volver a ella.
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") void actualizarDisenos(true);
    };
    const intervalo = window.setInterval(alVolver, INTERVALO_DISENOS_MS);
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, disenosServidor]);

  // Si el servidor entrega datos nuevos (por ejemplo tras guardar), se descartan los pedidos aparte.
  const vivoVigente = vivos && vivos.base === disenosServidor ? vivos.lista : null;
  const disenos = vivoVigente ?? disenosServidor;
  const errorDisenos = vivoVigente ? false : errorServidor;

  const grupo = grupos.find((item) => item.id === grupoId) ?? grupos[0];
  const participantes = grupo?.participantes ?? [];
  const grupoMixto = Boolean(grupo?.productosPermitidosIds?.length);
  const productosActivos = grupoMixto ? grupo?.productosPermitidos?.map(({ id }) => id) ?? [] : [grupo?.tipoProductoId];

  // Un grupo sin tallas ni diseños que admitan su producto no se puede completar: casi siempre el producto
  // quedó inactivo o mal configurado. Solo se afirma cuando ambas cargas salieron bien, para no confundirlo con un fallo.
  const grupoNoDisponible =
    Boolean(grupo) &&
    !errorTallas &&
    !errorDisenos &&
    !tallas.some((talla) => productosActivos.includes(talla.tipoProductoId)) &&
    !disenos.some((diseno) => diseno.tiposProductoIds.some((id) => productosActivos.includes(id)));
  const participante = seleccion?.tipo === "persona" ? participantes.find((item) => item.id === seleccion.id) : undefined;
  const esperandoDatos = seleccion?.tipo === "persona" && !participante;

  const cortePorPrenda = grupo?.cortePorPrenda ?? false;
  const completados = participantes.filter((item) => datosCompletos(item, cortePorPrenda)).length;
  const todasLasPrendas = participantes.flatMap((item) => item.prendas);
  const prendasRegistradas = todasLasPrendas.filter((prenda) => prenda.tipoPrenda === "VENTA").length;
  const prendasDeRegalo = todasLasPrendas.filter((prenda) => prenda.tipoPrenda === "OBSEQUIO").length;
  const diferenciaPrendas = prendasRegistradas - (grupo?.cantidadContratada ?? 0);

  const filtrados = participantes.filter((item) => item.nombrePersona.toLowerCase().includes(busqueda.trim().toLowerCase()));
  const pendientes = filtrados.filter((item) => !datosCompletos(item, cortePorPrenda));
  const listos = filtrados.filter((item) => datosCompletos(item, cortePorPrenda));

  const prendaEnEdicion = participante
    ? prendaActiva === "nueva"
      ? undefined
      : (participante.prendas.find((item) => item.id === prendaActiva) ?? participante.prendas[0])
    : undefined;
  const creandoPrenda = Boolean(participante) && !prendaEnEdicion;

  function mostrarAviso(mensaje: string) {
    setAviso(mensaje);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setAviso(""), 3000);
  }

  function elegirPersona(id: string) {
    setSeleccion({ tipo: "persona", id });
    setPrendaActiva(null);
    setError("");
  }

  function nuevaPersona() {
    setSeleccion({ tipo: "nueva", clave: ++contadorNuevas.current });
    setPrendaActiva(null);
    setError("");
  }

  function cambiarGrupo(id: string) {
    setGrupoId(id);
    setSeleccion(null);
    setPrendaActiva(null);
    setBusqueda("");
    setError("");
  }

  function guardar(formulario: HTMLFormElement, yOtra: boolean) {
    if (!grupo) return;
    const form = new FormData(formulario);
    const productoId = String(form.get("productoId") ?? "");
    if (grupoMixto && !productosActivos.includes(productoId)) {
      setError("Elige un producto disponible para este grupo.");
      return;
    }
    const nombre = String(form.get("nombrePersona") ?? "").trim();
    if (!nombre) {
      setError("Escribe el nombre de la persona.");
      return;
    }
    const datos = datosPrendaDeForm(form, errorDisenos);
    if (!datos) {
      setError("Elige un diseño compatible con el producto y la condición de arquero.");
      return;
    }
    const pendienteIncompleto = prendaEnEdicion ? pendientesRef.current?.validar() : null;
    if (pendienteIncompleto) {
      setError(pendienteIncompleto);
      return;
    }
    setError("");

    iniciarTransicion(async () => {
      let personaId = participante?.id;
      if (!personaId) {
        const creada = await actionCrearParticipante(token, grupo.id, nombre);
        if (!creada.ok || !creada.data) {
          setError(creada.error ?? "No se pudo agregar a la persona.");
          return;
        }
        personaId = creada.data.id;
        // Si la prenda falla, la persona ya existe: se queda seleccionada para reintentar.
        setSeleccion({ tipo: "persona", id: personaId });
      } else if (nombre !== participante?.nombrePersona) {
        const renombrada = await actionActualizarParticipante(token, personaId, nombre);
        if (!renombrada.ok) {
          setError(renombrada.error ?? "No se pudo cambiar el nombre.");
          return;
        }
      }

      const resultado = prendaEnEdicion
        ? await actionActualizarPrenda(token, prendaEnEdicion.id, { ...datos, ...(grupoMixto && productoId !== prendaEnEdicion.tipoProductoId ? { tipoProductoId: productoId } : {}) })
        : await actionCrearPrenda(token, { participanteId: personaId, grupoId: grupo.id, ...datos, ...(grupoMixto ? { tipoProductoId: productoId } : {}) });
      if (!resultado.ok) {
        setError(`${nombre} quedó registrada, pero no se pudo guardar la prenda: ${resultado.error ?? "inténtalo de nuevo."}`);
        router.refresh();
        return;
      }

      const errorExtra = prendaEnEdicion ? await pendientesRef.current?.guardar() : null;
      if (errorExtra) {
        setError(`Los datos de la prenda se guardaron, pero ${errorExtra}`);
        router.refresh();
        return;
      }

      mostrarAviso(yOtra ? `${nombre} guardada. Agrega a la siguiente persona.` : "Cambios guardados");
      if (yOtra) nuevaPersona();
      else {
        setSeleccion({ tipo: "persona", id: personaId });
        setPrendaActiva(null);
      }
      router.refresh();
    });
  }

  function confirmarEliminar() {
    if (!eliminar) return;
    iniciarTransicion(async () => {
      const resultado =
        eliminar.tipo === "persona" ? await actionEliminarParticipante(token, eliminar.id) : await actionEliminarPrenda(token, eliminar.id);
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar.");
        setEliminar(null);
        return;
      }
      if (eliminar.tipo === "persona") setSeleccion(null);
      setPrendaActiva(null);
      setEliminar(null);
      mostrarAviso(eliminar.tipo === "persona" ? "Persona eliminada" : "Prenda eliminada");
      router.refresh();
    });
  }

  async function verMockup(versionId: string) {
    const resultado = await actionObtenerImagenMockup(token, versionId);
    if (!resultado.ok || !resultado.data) setError(resultado.error ?? "No se pudo abrir el diseño.");
    else setImagen(resultado.data.url);
  }

  if (!grupo) return <p className={estilos.vacioPrincipal}>Este pedido todavía no tiene grupos para completar.</p>;

  const hayPanel = seleccion !== null;

  return (
    <div className={`${estilos.portal} ${hayPanel ? estilos.conSeleccion : ""}`}>
      {grupos.length > 1 && (
        <nav className={estilos.grupos} aria-label="Seleccionar grupo">
          {grupos.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === grupo.id} onClick={() => cambiarGrupo(item.id)}>
              {item.nombre}
            </button>
          ))}
        </nav>
      )}

      <section className={`${estilos.resumen} ${estilos.ocultarConPanel}`}>
        <div className={estilos.resumenCabecera}>
          <span className={estilos.iconoGrupo}>
            <Shirt size={22} aria-hidden="true" />
          </span>
          <div>
            <h2>{grupo.nombre}</h2>
            <p>
              {grupoMixto ? "Varios productos" : grupo.tipoProductoNombre} · {participantes.length} {participantes.length === 1 ? "persona" : "personas"} ·{" "}
              {grupo.cantidadContratada} prendas solicitadas
            </p>
          </div>
        </div>
        <div className={estilos.progreso}>
          <div>
            <span>
              {completados} de {participantes.length} personas con datos completos
            </span>
            <strong>{participantes.length ? Math.round((completados / participantes.length) * 100) : 0}%</strong>
          </div>
          <progress aria-label="Personas con datos completos" value={completados} max={Math.max(participantes.length, 1)} />
        </div>
        <p className={`${estilos.conteo} ${diferenciaPrendas !== 0 ? estilos.conteoAlerta : ""}`}>
          <Shirt size={16} aria-hidden="true" />
          <strong>
            {prendasRegistradas} de {grupo.cantidadContratada} prendas registradas
          </strong>
          {prendasDeRegalo > 0 && (
            <span>
              {" "}
              · {prendasDeRegalo} {prendasDeRegalo === 1 ? "prenda de regalo" : "prendas de regalo"} aparte
            </span>
          )}
          {diferenciaPrendas !== 0 && (
            <span>
              {" "}
              · {Math.abs(diferenciaPrendas)} {Math.abs(diferenciaPrendas) === 1 ? "prenda" : "prendas"}{" "}
              {diferenciaPrendas > 0
                ? diferenciaPrendas === 1
                  ? "adicional"
                  : "adicionales"
                : "pendiente" + (diferenciaPrendas === -1 ? "" : "s")}
            </span>
          )}
        </p>
      </section>

      {grupoNoDisponible && grupo && (
        <div role="alert" className={estilos.grupoNoDisponible}>
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>Este grupo todavía no se puede completar</strong>
            <p>
              {grupoMixto ? "Los productos del grupo aún no tienen opciones disponibles." : `El producto «${grupo.tipoProductoNombre}» no tiene tallas ni diseños disponibles.`} Comunícate con
              Sublitex para que lo revisen; cuando lo corrijan, esta pantalla se actualizará sola.
            </p>
          </div>
        </div>
      )}

      {novedad && (
        <p role="status" className={estilos.novedad}>
          <Sparkles size={16} aria-hidden="true" /> {novedad}
        </p>
      )}

      <div className={estilos.paneles}>
        <aside className={`${estilos.lista} ${hayPanel ? estilos.listaConPanel : ""}`} aria-label="Personas del grupo">
          <div className={estilos.listaCabecera}>
            <h3>
              <Users size={17} aria-hidden="true" /> Personas ({participantes.length})
            </h3>
            <button type="button" className={estilos.botonPrimario} onClick={nuevaPersona}>
              <UserPlus size={16} aria-hidden="true" /> Agregar persona
            </button>
          </div>

          {participantes.length >= NUMERO_BUSCADOR && (
            <label className={estilos.buscador}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Buscar persona"
                aria-label="Buscar persona"
              />
            </label>
          )}

          {participantes.length === 0 ? (
            <div className={estilos.listaVacia}>
              <UserRound size={28} aria-hidden="true" />
              <p>Aún no hay personas. Empieza agregando a la primera.</p>
            </div>
          ) : (
            <div className={estilos.items}>
              {[
                { titulo: "Por completar", items: pendientes },
                { titulo: "Datos completos", items: listos },
              ].map(
                (seccion) =>
                  seccion.items.length > 0 && (
                    <div key={seccion.titulo}>
                      <p className={estilos.seccionLista}>
                        {seccion.titulo} ({seccion.items.length})
                      </p>
                      <ul>
                        {seccion.items.map((item) => (
                          <ItemPersona
                            key={item.id}
                            participante={item}
                            cortePorPrenda={cortePorPrenda}
                            activo={seleccion?.tipo === "persona" && seleccion.id === item.id}
                            alElegir={() => elegirPersona(item.id)}
                          />
                        ))}
                      </ul>
                    </div>
                  ),
              )}
              {filtrados.length === 0 && <p className={estilos.sinResultados}>Ninguna persona coincide con «{busqueda}».</p>}
            </div>
          )}
        </aside>

        <section className={`${estilos.panel} ${hayPanel ? estilos.panelAbierto : ""}`} aria-live="polite">
          {!hayPanel && (
            <div className={estilos.panelVacio}>
              <UserRound size={36} aria-hidden="true" />
              <h3>Elige una persona o agrega una nueva</h3>
              <p>Aquí aparecerán sus datos, su prenda, el diseño y los detalles adicionales.</p>
              <button type="button" className={estilos.botonPrimario} onClick={nuevaPersona}>
                <UserPlus size={16} aria-hidden="true" /> Agregar persona
              </button>
            </div>
          )}

          {esperandoDatos && <p className={estilos.cargando}>Actualizando…</p>}

          {hayPanel && !esperandoDatos && (
            <>
              <div className={estilos.panelCabecera}>
                <button type="button" className={estilos.volver} onClick={() => setSeleccion(null)}>
                  <ArrowLeft size={18} aria-hidden="true" /> Personas
                </button>
                <div className={estilos.panelTitulo}>
                  <span className={estilos.avatar}>
                    <UserRound size={22} aria-hidden="true" />
                  </span>
                  <div>
                    <h3>{participante ? participante.nombrePersona : "Nueva persona"}</h3>
                    <p>
                      {participante
                        ? datosCompletos(participante, cortePorPrenda)
                          ? "Datos completos"
                          : pendientesPersona(participante, cortePorPrenda)
                        : `Se agrega a ${grupo.nombre}`}
                    </p>
                  </div>
                </div>
                {aviso && (
                  <span role="status" className={estilos.avisoGuardado}>
                    <CheckCircle2 size={15} aria-hidden="true" /> {aviso}
                  </span>
                )}
              </div>

              {participante && participante.prendas.length > 0 && (
                <div className={estilos.pestanasPrenda} role="tablist" aria-label="Prendas de la persona">
                  {participante.prendas.map((prenda, indice) => {
                    const faltan = faltantesPrenda(prenda, cortePorPrenda).length;
                    const activa = prendaEnEdicion?.id === prenda.id;
                    return (
                      <button
                        key={prenda.id}
                        type="button"
                        role="tab"
                        aria-selected={activa}
                        className={activa ? estilos.pestanaActiva : ""}
                        onClick={() => {
                          setPrendaActiva(prenda.id);
                          setError("");
                        }}
                      >
                        {grupoMixto ? grupo.productosPermitidos?.find((producto) => producto.id === prenda.tipoProductoId)?.nombre ?? `Prenda ${indice + 1}` : `Prenda ${indice + 1}`}
                        {faltan > 0 ? (
                          <AlertCircle size={14} className={estilos.iconoFalta} aria-label="Incompleta" />
                        ) : (
                          <CheckCircle2 size={14} className={estilos.iconoOk} aria-label="Completa" />
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={creandoPrenda}
                    className={creandoPrenda ? estilos.pestanaActiva : ""}
                    onClick={() => {
                      setPrendaActiva("nueva");
                      setError("");
                    }}
                  >
                    <Plus size={14} aria-hidden="true" /> Agregar otra prenda
                  </button>
                </div>
              )}

              <form
                key={`${participante?.id ?? (seleccion?.tipo === "nueva" ? seleccion.clave : "")}-${prendaEnEdicion?.id ?? "nueva"}`}
                onSubmit={(evento: FormEvent<HTMLFormElement>) => {
                  evento.preventDefault();
                  guardar(evento.currentTarget, false);
                }}
                className={estilos.formulario}
              >
                <section className={estilos.bloque}>
                  <h4 className={estilos.bloqueTitulo}>
                    <UserRound size={17} aria-hidden="true" /> Datos de la persona
                  </h4>
                  <label className={estilos.campo}>
                    <span>Nombre de la persona</span>
                    <input
                      name="nombrePersona"
                      type="text"
                      required
                      defaultValue={participante?.nombrePersona ?? ""}
                      autoComplete="off"
                      autoFocus={!participante}
                      placeholder="Nombre y apellido"
                    />
                    <small className={estilos.ayudaCampo}>Este nombre se usa para identificar a la persona.</small>
                  </label>
                </section>

                <section className={estilos.bloque}>
                  <h4 className={estilos.bloqueTitulo}>
                    <Shirt size={17} aria-hidden="true" /> {prendaEnEdicion ? "Datos de la prenda" : "Prenda"}
                  </h4>
                  {prendaEnEdicion && faltantesPrenda(prendaEnEdicion, cortePorPrenda).length > 0 && (
                    <p className={estilos.faltan}>
                      <AlertCircle size={15} aria-hidden="true" /> Falta: {faltantesPrenda(prendaEnEdicion, cortePorPrenda).join(", ")}
                    </p>
                  )}
                  <CamposPrenda
                    token={token}
                    grupo={grupo}
                    prenda={prendaEnEdicion}
                    tallas={tallas}
                    cortes={opcionesCorte(atributos)}
                    disenos={disenos}
                    errorDisenos={errorDisenos}
                    actualizando={actualizando}
                    alVerMockup={verMockup}
                    alActualizarDisenos={() => void actualizarDisenos(false)}
                  />
                </section>

                {error && (
                  <p role="alert" className={estilos.error}>
                    {error}
                  </p>
                )}

                <div className={estilos.barraAcciones}>
                  {participante && (
                    <div className={estilos.accionesPeligro}>
                      {prendaEnEdicion && (
                        <button
                          type="button"
                          className={estilos.botonPeligroSuave}
                          disabled={pendiente}
                          onClick={() => setEliminar({ tipo: "prenda", id: prendaEnEdicion.id, nombre: participante.nombrePersona })}
                        >
                          <Trash2 size={15} aria-hidden="true" /> Eliminar prenda
                        </button>
                      )}
                      <button
                        type="button"
                        className={estilos.botonPeligroSuave}
                        disabled={pendiente}
                        onClick={() => setEliminar({ tipo: "persona", id: participante.id, nombre: participante.nombrePersona })}
                      >
                        <Trash2 size={15} aria-hidden="true" /> Eliminar persona
                      </button>
                    </div>
                  )}
                  <div className={estilos.accionesGuardar}>
                    {!participante && (
                      <button
                        type="button"
                        className={estilos.botonSecundario}
                        disabled={pendiente}
                        onClick={(evento) => {
                          if (evento.currentTarget.form) guardar(evento.currentTarget.form, true);
                        }}
                      >
                        Guardar y agregar otra
                      </button>
                    )}
                    <button type="submit" className={estilos.botonPrimario} disabled={pendiente}>
                      <Save size={16} aria-hidden="true" />{" "}
                      {pendiente ? "Guardando…" : participante ? "Guardar cambios" : "Guardar persona"}
                    </button>
                  </div>
                </div>
              </form>

              {prendaEnEdicion && (
                <PersonalizacionesPrenda
                  token={token}
                  prenda={prendaEnEdicion}
                  ubicaciones={ubicaciones}
                  atributos={cortePorPrenda ? atributos.filter((atributo) => atributo.codigo !== CODIGO_ATRIBUTO_CORTE) : atributos}
                  disenos={disenos}
                  alError={setError}
                  registrarPendientes={registrarPendientes}
                />
              )}
              {participante && creandoPrenda && participante.prendas.length > 0 && (
                <p className={estilos.ayudaBloque}>
                  Guarda esta prenda para poder agregarle detalles adicionales.{" "}
                  <button
                    type="button"
                    className={estilos.botonSecundario}
                    onClick={() => {
                      setPrendaActiva(participante.prendas[0].id);
                      setError("");
                    }}
                  >
                    Cancelar nueva prenda
                  </button>
                </p>
              )}
            </>
          )}
        </section>
      </div>

      {eliminar && (
        <DialogoPortal
          titulo={eliminar.tipo === "persona" ? "¿Eliminar a esta persona?" : "¿Eliminar esta prenda?"}
          textoConfirmar="Sí, eliminar"
          peligro
          pendiente={pendiente}
          onConfirmar={confirmarEliminar}
          onCerrar={() => setEliminar(null)}
        >
          {eliminar.tipo === "persona" ? (
            <p>
              Se eliminará a <strong>{eliminar.nombre}</strong> junto con todas sus prendas y personalizaciones. Esta acción no se puede
              deshacer.
            </p>
          ) : (
            <p>
              Se eliminará la prenda de <strong>{eliminar.nombre}</strong> con sus detalles y personalizaciones. Esta acción no se puede
              deshacer.
            </p>
          )}
        </DialogoPortal>
      )}

      {imagen && (
        <div className={estilos.visor} onClick={() => setImagen(null)}>
          <button type="button" className={estilos.botonSecundario} onClick={() => setImagen(null)}>
            Cerrar imagen
          </button>
          <img src={imagen} alt="Diseño aprobado" onClick={(evento) => evento.stopPropagation()} />
        </div>
      )}
    </div>
  );
}

function ItemPersona({ participante, cortePorPrenda, activo, alElegir }: { participante: Participante; cortePorPrenda: boolean; activo: boolean; alElegir: () => void }) {
  const completo = datosCompletos(participante, cortePorPrenda);
  return (
    <li>
      <button
        type="button"
        className={`${estilos.item} ${completo ? estilos.itemCompleto : estilos.itemPendiente} ${activo ? estilos.itemActivo : ""}`}
        aria-current={activo ? "true" : undefined}
        onClick={alElegir}
      >
        <span className={estilos.avatarChico}>
          <UserRound size={18} aria-hidden="true" />
        </span>
        <span className={estilos.itemTexto}>
          <strong>{participante.nombrePersona}</strong>
          <small>
            {participante.prendas.length} {participante.prendas.length === 1 ? "prenda" : "prendas"}
            {!completo && ` · ${pendientesPersona(participante, cortePorPrenda)}`}
          </small>
        </span>
        {completo ? (
          <CheckCircle2 size={20} className={estilos.iconoOk} aria-label="Datos completos" />
        ) : (
          <AlertCircle size={20} className={estilos.iconoFalta} aria-label="Por completar" />
        )}
      </button>
    </li>
  );
}
