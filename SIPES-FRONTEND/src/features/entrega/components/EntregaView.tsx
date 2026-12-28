"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, PackageCheck, Store, Truck } from "lucide-react";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/resultado";
import { puede } from "@/lib/auth/permisos";
import type { RolUsuario } from "@/lib/auth/roles";
import type { EstadoPedido } from "@/types/pedido";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import type { DatosEntrega, EntregaRegalo } from "../api/entrega.api";
import type { ResumenComercial } from "@/features/comercial/api/comercial.api";
import { PagoRecojo } from "./PagoRecojo";
import { CabeceraEntrega } from "./CabeceraEntrega";
import { RegistroDespacho } from "./RegistroDespacho";
import { RegaloEntrega } from "./RegaloEntrega";
import { SeguimientoEntrega } from "./SeguimientoEntrega";
import type { MensajeEntrega, PagoEnvio } from "./tiposEntrega";
import { datosEntregaCompletos } from "../utils/disponibilidadDespacho";
import { actionEntregarPedido, actionGuardarEntrega, actionRegistrarAgencia, type DatosEntregaInput } from "../actions/entrega.actions";
import styles from "./entrega.module.css";

type Modalidad = DatosEntregaInput["modalidad"];
type CampoEntrega =
  | "nombreCompleto"
  | "dni"
  | "celular"
  | "departamento"
  | "provincia"
  | "distrito"
  | "agencia"
  | "correo"
  | "motivoCambio"
  | "correccionCoordinada";

interface EntregaViewProps {
  pedidoId: string;
  pedidoCodigo: string;
  nombreProyecto: string | null;
  datos: DatosEntrega | null;
  regalo: EntregaRegalo | null;
  numeroGuia: string | null;
  claveEntregadaEn: string | null;
  rol: RolUsuario | null;
  pedidoEstado: EstadoPedido;
  comercialCerrado: boolean;
  resumenComercial: ResumenComercial | null;
  errorResumenComercial: string | null;
  error?: string | null;
}

export function EntregaView({
  pedidoId,
  pedidoCodigo,
  datos,
  regalo,
  numeroGuia,
  rol,
  pedidoEstado,
  comercialCerrado,
  resumenComercial,
  errorResumenComercial,
  error,
}: EntregaViewProps) {
  const router = useRouter();
  const [corrigiendoEntrega, setCorrigiendoEntrega] = useState(false);
  const [correccionCoordinada, setCorreccionCoordinada] = useState(false);
  const entregaEnAgencia = Boolean(datos?.entregadoAgenciaEn);
  const puedeEditarEntrega = puede(rol, "entrega.guardar") && pedidoEstado !== "ENTREGADO" && pedidoEstado !== "CANCELADO";
  const puedeGuardar = puedeEditarEntrega && (!entregaEnAgencia || corrigiendoEntrega);
  const puedeOperar = puede(rol, "entrega.guiaYClave");
  const puedeConfirmar = datos?.modalidad === "RECOJO_EN_LOCAL" ? rol === "DESPACHO" : rol === "RECEPCIONISTA" || rol === "ADMINISTRADOR";
  const [modalidad, setModalidad] = useState<Modalidad>(datos?.modalidad ?? "ENVIO_PROVINCIA");
  const [nombreCompleto, setNombreCompleto] = useState(datos?.nombreCompleto ?? "");
  const [dni, setDni] = useState(datos?.dni ?? "");
  const [celular, setCelular] = useState(datos?.celular ?? "");
  const [ciudad, setCiudad] = useState(datos?.ciudad ?? "");
  const [departamento, setDepartamento] = useState(datos?.departamento ?? "");
  const [provincia, setProvincia] = useState(datos?.provincia ?? "");
  const [agenciaDestino, setAgenciaDestino] = useState(datos?.agenciaDestino ?? "");
  const [distrito, setDistrito] = useState(datos?.distrito ?? "");
  const [agencia, setAgencia] = useState(datos?.agencia ?? "");
  const [direccion, setDireccion] = useState(datos?.direccion ?? "");
  const [referencia, setReferencia] = useState(datos?.referencia ?? "");
  const [correo, setCorreo] = useState(datos?.correo ?? "");
  const [codigoRecojo, setCodigoRecojo] = useState(datos?.codigoRecojo ?? "");
  const [guia, setGuia] = useState(numeroGuia ?? "");
  const [costoEnvio, setCostoEnvio] = useState(datos?.costoEnvio != null ? String(datos.costoEnvio) : "");
  const [pagoEnvio, setPagoEnvio] = useState<PagoEnvio>(datos?.pagoEnvio ?? "");
  const [mensaje, setMensaje] = useState<MensajeEntrega | null>(null);
  const [erroresCampos, setErroresCampos] = useState<Partial<Record<CampoEntrega, string>>>({});
  const [mensajeEnvio, setMensajeEnvio] = useState<MensajeEntrega | null>(null);
  const [mensajeSeguimiento, setMensajeSeguimiento] = useState<MensajeEntrega | null>(null);
  const [registrandoPago, setRegistrandoPago] = useState(false);
  const [pagoRegistrado, setPagoRegistrado] = useState(false);
  const [motivoCambio, setMotivoCambio] = useState("");
  const [confirmandoRecojo, setConfirmandoRecojo] = useState(false);
  const [confirmacionEnvio, setConfirmacionEnvio] = useState<"agencia" | "cliente" | null>(null);
  const [entregaAgenciaConfirmada, setEntregaAgenciaConfirmada] = useState(false);
  const [documentoVerificado, setDocumentoVerificado] = useState(false);
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const esRecojo = modalidad === "RECOJO_EN_LOCAL";
  const recojoRegistrado = datos?.modalidad === "RECOJO_EN_LOCAL";
  const datosCompletos = datosEntregaCompletos(datos);
  const envioNoHabilitado =
    rol === "DESPACHO" && Boolean(datos) && !recojoRegistrado && !comercialCerrado && pedidoEstado === "LISTO_PARA_ENTREGA";
  const pedidoEntregado = pedidoEstado === "ENTREGADO";
  const enEntrega = pedidoEstado === "LISTO_PARA_ENTREGA" || pedidoEntregado;
  const puedeVerComercial = puede(rol, "comercial.ver");
  const confirmacionReemplazable =
    resumenComercial?.confirmacionActiva?.estado === "FIRMADA" && (pedidoEstado === "EN_REVISION" || pedidoEstado === "EN_DISENO");
  const hayCambios =
    Boolean(datos) &&
    (modalidad !== datos?.modalidad ||
      nombreCompleto !== (datos?.nombreCompleto ?? "") ||
      dni !== (datos?.dni ?? "") ||
      celular !== (datos?.celular ?? "") ||
      ciudad !== (datos?.ciudad ?? "") ||
      departamento !== (datos?.departamento ?? "") ||
      provincia !== (datos?.provincia ?? "") ||
      agenciaDestino !== (datos?.agenciaDestino ?? "") ||
      distrito !== (datos?.distrito ?? "") ||
      agencia !== (datos?.agencia ?? "") ||
      direccion !== (datos?.direccion ?? "") ||
      referencia !== (datos?.referencia ?? "") ||
      correo !== (datos?.correo ?? "") ||
      codigoRecojo !== (datos?.codigoRecojo ?? ""));

  useEffect(() => {
    if (!mensaje || mensaje.error) return;
    const temporizador = setTimeout(() => setMensaje(null), 4000);
    return () => clearTimeout(temporizador);
  }, [mensaje]);

  useEffect(() => {
    if (!mensajeEnvio || mensajeEnvio.error) return;
    const temporizador = setTimeout(() => setMensajeEnvio(null), 4000);
    return () => clearTimeout(temporizador);
  }, [mensajeEnvio]);
  const saldoNumerico = resumenComercial?.saldo != null ? Number(resumenComercial.saldo) : null;
  const saldoPendiente =
    resumenComercial?.confirmacionActiva?.estado === "FIRMADA" &&
    saldoNumerico !== null &&
    Number.isFinite(saldoNumerico) &&
    saldoNumerico > 0
      ? resumenComercial.saldo
      : null;
  const puedeCobrarRecojo =
    rol === "DESPACHO" &&
    pedidoEstado === "LISTO_PARA_ENTREGA" &&
    recojoRegistrado &&
    datosCompletos &&
    !comercialCerrado &&
    saldoPendiente !== null;
  const motivoEntregaBloqueada = !datos
    ? "Recepción debe registrar primero los datos de entrega."
    : !datosCompletos
      ? "Recepción debe completar los datos de entrega antes de continuar."
      : pedidoEstado !== "LISTO_PARA_ENTREGA"
        ? "El pedido debe estar en entrega para confirmar la recepción."
        : datos.modalidad !== "RECOJO_EN_LOCAL" && !datos.entregadoAgenciaEn
          ? "Despacho debe registrar primero la entrega del paquete a la agencia."
          : !comercialCerrado
            ? rol === "DESPACHO" && recojoRegistrado
              ? saldoPendiente
                ? "Registra el pago pendiente antes de entregar el pedido."
                : "No se puede confirmar la entrega todavía. Consulta con Recepción el estado del pago."
              : "Revisa la confirmación y el saldo antes de confirmar la entrega."
            : regalo?.pendiente
              ? "Registra la entrega del regalo antes de marcar el pedido como entregado."
              : null;

  function iniciarConfirmacion() {
    setMensajeSeguimiento(null);
    if (datos?.modalidad === "RECOJO_EN_LOCAL") {
      setDocumentoVerificado(false);
      setErrorConfirmacion(null);
      setConfirmandoRecojo(true);
    } else setConfirmacionEnvio("cliente");
  }

  function confirmarEntrega(dniVerificado?: string) {
    setMensajeSeguimiento(null);
    iniciar(async () => {
      try {
        const resultado = await actionEntregarPedido(pedidoId, dniVerificado);
        if (resultado.sesionExpirada) {
          router.replace(RUTA_SESION_EXPIRADA);
          return;
        }
        if (!resultado.ok) {
          setMensajeSeguimiento({ texto: resultado.error ?? "No se pudo confirmar la entrega.", error: true });
          return;
        }
        setConfirmandoRecojo(false);
        setConfirmacionEnvio(null);
        setMensajeSeguimiento({ texto: "La entrega del pedido se confirmó correctamente.", error: false });
        window.dispatchEvent(new Event("sipes:entregas-actualizadas"));
        router.refresh();
      } catch {
        setMensajeSeguimiento({ texto: "No se pudo confirmar la entrega. Inténtalo nuevamente.", error: true });
      }
    });
  }

  function ejecutar(
    accion: () => Promise<{ ok: boolean; error?: string; sesionExpirada?: boolean }>,
    esEnvio = false,
    alGuardar?: () => void,
  ) {
    if (esEnvio) setMensajeEnvio(null);
    else setMensaje(null);
    iniciar(async () => {
      const resultado = await accion();
      if (resultado.sesionExpirada) {
        router.replace(RUTA_SESION_EXPIRADA);
        return;
      }
      if (!resultado.ok) {
        const texto = resultado.error ?? "No se pudo completar la acción.";
        if (esEnvio) setMensajeEnvio({ texto, error: true });
        else setMensaje({ texto, error: true });
      } else {
        alGuardar?.();
        if (esEnvio) setMensajeEnvio({ texto: "Datos de envío guardados correctamente.", error: false });
        else setMensaje({ texto: "Datos de entrega guardados correctamente.", error: false });
        window.dispatchEvent(new Event("sipes:entregas-actualizadas"));
        router.refresh();
      }
    });
  }

  function guardarEnvio(actualizacion: boolean) {
    ejecutar(
      () =>
        actionRegistrarAgencia(
          pedidoId,
          {
            numeroGuia: guia.trim() || undefined,
            costoEnvio: costoEnvio === "" ? undefined : Number(costoEnvio),
            pagoEnvio: pagoEnvio || undefined,
            confirmadoAgencia: actualizacion ? undefined : entregaAgenciaConfirmada,
          },
          actualizacion,
        ),
      true,
    );
  }

  function solicitarGuardarEnvio(actualizacion: boolean) {
    if (!actualizacion && !comercialCerrado) {
      setMensajeEnvio({
        texto: "Comercial debe estar cerrado antes de entregar el paquete a la agencia. Recepción debe revisar la confirmación y el pago.",
        error: true,
      });
      return;
    }
    if (costoEnvio.trim() === "" || !Number.isFinite(Number(costoEnvio)) || Number(costoEnvio) < 0) {
      setMensajeEnvio({ texto: "Ingresa el costo de envío; utiliza 0 si no tiene costo.", error: true });
      return;
    }
    if (pagoEnvio !== "DESTINATARIO" && pagoEnvio !== "SUBLITEX") {
      setMensajeEnvio({ texto: "Selecciona quién paga el envío.", error: true });
      return;
    }
    if (!actualizacion && !entregaAgenciaConfirmada) {
      setMensajeEnvio({ texto: "Confirma que entregaste el paquete a la agencia.", error: true });
      return;
    }
    setMensajeEnvio(null);
    if (actualizacion) guardarEnvio(true);
    else setConfirmacionEnvio("agencia");
  }

  function guardar(event: React.FormEvent) {
    event.preventDefault();
    const formulario = event.currentTarget as HTMLFormElement;
    const nombre = nombreCompleto.trim();
    const documento = dni.trim();
    const telefono = celular.trim();
    const destino = ciudad.trim();
    const agenciaEntrega = agencia.trim();
    const referenciaEntrega = referencia.trim();

    const errores: Partial<Record<CampoEntrega, string>> = {};
    if (!nombre) errores.nombreCompleto = esRecojo ? "Ingresa el nombre de la persona autorizada." : "Ingresa el nombre completo.";
    if (!/^\d{8}$/.test(documento)) errores.dni = "Ingresa un DNI de 8 dígitos.";
    if (!esRecojo && !telefono) errores.celular = "Ingresa el celular.";
    else if (telefono && !/^\d+$/.test(telefono)) errores.celular = "El celular solo debe contener dígitos.";
    if (!esRecojo && !departamento.trim()) errores.departamento = "Ingresa el departamento de destino.";
    if (!esRecojo && !provincia.trim()) errores.provincia = "Ingresa la provincia de destino.";
    if (!esRecojo && !distrito.trim()) errores.distrito = "Ingresa el distrito de destino.";
    if (!esRecojo && !agenciaEntrega) errores.agencia = "Ingresa la agencia o el medio de envío.";
    if (correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) errores.correo = "Ingresa un correo válido.";
    if ((comercialCerrado || entregaEnAgencia) && datos && hayCambios && !motivoCambio.trim())
      errores.motivoCambio = "Indica el motivo del cambio.";
    if (entregaEnAgencia && !correccionCoordinada)
      errores.correccionCoordinada = "Confirma que coordinaste la corrección con Despacho y la agencia.";
    setErroresCampos(errores);
    setMensaje(null);
    const primerCampo = Object.keys(errores)[0];
    if (primerCampo) {
      const campo = formulario.elements.namedItem(primerCampo);
      if (campo instanceof HTMLElement) {
        campo.scrollIntoView({ behavior: "smooth", block: "center" });
        campo.focus({ preventScroll: true });
      }
      return;
    }

    const datosGuardar: DatosEntregaInput = esRecojo
      ? {
          modalidad,
          nombreCompleto: nombre,
          dni: documento,
          celular: telefono || undefined,
          correo: correo.trim() || undefined,
          motivoCambio: hayCambios ? motivoCambio.trim() || undefined : undefined,
          codigoRecojo: datos?.modalidad === "RECOJO_EN_LOCAL" ? datos.codigoRecojo || undefined : undefined,
        }
      : {
          modalidad,
          correccionCoordinada: (entregaEnAgencia && correccionCoordinada) || undefined,
          motivoCambio: hayCambios ? motivoCambio.trim() || undefined : undefined,
          nombreCompleto: nombre,
          dni: documento,
          celular: telefono,
          ciudad: destino || undefined,
          departamento: departamento.trim(),
          provincia: provincia.trim(),
          agenciaDestino: agenciaDestino.trim() || undefined,
          distrito: distrito.trim() || undefined,
          agencia: agenciaEntrega,
          referencia: referenciaEntrega || undefined,
          codigoRecojo: codigoRecojo.trim() || undefined,
          direccion: direccion.trim() || undefined,
          correo: correo.trim() || undefined,
        };
    ejecutar(
      () => actionGuardarEntrega(pedidoId, datosGuardar),
      false,
      () => {
        setCorrigiendoEntrega(false);
        setCorreccionCoordinada(false);
        setMotivoCambio("");
      },
    );
  }

  function cancelarCorreccion() {
    setNombreCompleto(datos?.nombreCompleto ?? "");
    setDni(datos?.dni ?? "");
    setCelular(datos?.celular ?? "");
    setCiudad(datos?.ciudad ?? "");
    setDepartamento(datos?.departamento ?? "");
    setProvincia(datos?.provincia ?? "");
    setDistrito(datos?.distrito ?? "");
    setAgencia(datos?.agencia ?? "");
    setAgenciaDestino(datos?.agenciaDestino ?? "");
    setDireccion(datos?.direccion ?? "");
    setReferencia(datos?.referencia ?? "");
    setCorreo(datos?.correo ?? "");
    setCodigoRecojo(datos?.codigoRecojo ?? "");
    setMotivoCambio("");
    setCorreccionCoordinada(false);
    setCorrigiendoEntrega(false);
    setMensaje(null);
    setErroresCampos({});
  }

  function campoError(campo: CampoEntrega) {
    return {
      name: campo,
      "aria-invalid": Boolean(erroresCampos[campo]),
      "aria-describedby": erroresCampos[campo] ? `error-entrega-${campo}` : undefined,
    };
  }

  function mensajeCampo(campo: CampoEntrega) {
    return (
      erroresCampos[campo] && (
        <span id={`error-entrega-${campo}`} className={styles.errorCampo}>
          {erroresCampos[campo]}
        </span>
      )
    );
  }

  return (
    <main className={styles.page}>
      <CabeceraEntrega
        pedidoId={pedidoId}
        rol={rol}
        pedidoEstado={pedidoEstado}
        comercialCerrado={comercialCerrado}
        saldoPendiente={saldoPendiente}
        errorResumenComercial={errorResumenComercial}
        puedeVerComercial={puedeVerComercial}
        puedeCobrarRecojo={puedeCobrarRecojo}
        recojoRegistrado={recojoRegistrado}
        pagoRegistrado={pagoRegistrado}
        onRegistrarPago={() => {
          setPagoRegistrado(false);
          setRegistrandoPago(true);
        }}
      />

      {error && (
        <div className={styles.alert} role="alert">
          {error}
        </div>
      )}

      <div className={styles.columnaPrincipal}>
        {rol !== "DESPACHO" ? (
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2>Datos de entrega</h2>
                <p>Selecciona la modalidad y completa la información necesaria.</p>
              </div>
              {!puedeGuardar && <span className={styles.readonly}>Solo lectura</span>}
            </div>
            {entregaEnAgencia && (
              <p className={styles.avisoBloqueo}>
                El paquete ya fue entregado a la agencia. Para corregir estos datos, coordina primero con Despacho y la agencia.
              </p>
            )}
            {entregaEnAgencia && puedeEditarEntrega && !corrigiendoEntrega && (
              <button type="button" className={styles.secondary} onClick={() => setCorrigiendoEntrega(true)}>
                Registrar corrección coordinada
              </button>
            )}
            <form
              onSubmit={guardar}
              noValidate
              className={styles.form}
              onChange={(event) => {
                const campo = event.target instanceof HTMLInputElement ? (event.target.name as CampoEntrega) : undefined;
                if (campo && erroresCampos[campo]) setErroresCampos((anteriores) => ({ ...anteriores, [campo]: undefined }));
                if (mensaje && !mensaje.error) setMensaje(null);
              }}
            >
              <fieldset className={styles.modalidades} disabled={!puedeGuardar || entregaEnAgencia}>
                <legend>Modalidad de entrega</legend>
                {(
                  [
                    { valor: "RECOJO_EN_LOCAL", titulo: "Recojo en local", descripcion: "Entrega a una persona autorizada", icono: Store },
                    { valor: "ENVIO_LOCAL", titulo: "Envío local", descripcion: "Envío dentro de la localidad", icono: Truck },
                    {
                      valor: "ENVIO_PROVINCIA",
                      titulo: "Envío a provincia",
                      descripcion: "Envío fuera de la localidad",
                      icono: PackageCheck,
                    },
                  ] as const
                ).map(({ valor, titulo, descripcion, icono: Icono }) => (
                  <label key={valor} className={`${styles.modalidad} ${modalidad === valor ? styles.modalidadActiva : ""}`}>
                    <input
                      type="radio"
                      name="modalidadEntrega"
                      value={valor}
                      checked={modalidad === valor}
                      onChange={() => {
                        setModalidad(valor);
                        setErroresCampos({});
                        setMensaje(null);
                      }}
                    />
                    <Icono size={21} aria-hidden="true" />
                    <span>
                      <strong>{titulo}</strong>
                      <small>{descripcion}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <h3 className={styles.formTitulo}>{esRecojo ? "Persona autorizada" : "Datos del destinatario y destino"}</h3>
              <label>
                {esRecojo ? "Persona autorizada para recoger *" : "Nombre completo *"}
                <input
                  {...campoError("nombreCompleto")}
                  value={nombreCompleto}
                  onChange={(event) => setNombreCompleto(event.target.value)}
                  disabled={!puedeGuardar}
                />
                {mensajeCampo("nombreCompleto")}
              </label>
              <label>
                DNI *
                <input
                  {...campoError("dni")}
                  inputMode="numeric"
                  maxLength={8}
                  value={dni}
                  onChange={(event) => setDni(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  disabled={!puedeGuardar}
                />
                {mensajeCampo("dni")}
              </label>
              <label>
                {esRecojo ? "Celular (opcional)" : "Celular *"}
                <input
                  {...campoError("celular")}
                  inputMode="numeric"
                  value={celular}
                  onChange={(event) => setCelular(event.target.value.replace(/\D/g, ""))}
                  disabled={!puedeGuardar}
                />
                {mensajeCampo("celular")}
              </label>
              {!esRecojo && datos?.ciudad && (
                <label>
                  Ciudad anterior
                  <input value={ciudad} onChange={(event) => setCiudad(event.target.value)} disabled={!puedeGuardar} />
                </label>
              )}
              {!esRecojo && (
                <label>
                  Departamento *
                  <input
                    {...campoError("departamento")}
                    maxLength={150}
                    value={departamento}
                    onChange={(event) => setDepartamento(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                  {mensajeCampo("departamento")}
                </label>
              )}
              {!esRecojo && (
                <label>
                  Provincia *
                  <input
                    {...campoError("provincia")}
                    maxLength={150}
                    value={provincia}
                    onChange={(event) => setProvincia(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                  {mensajeCampo("provincia")}
                </label>
              )}
              {!esRecojo && (
                <label>
                  Distrito *
                  <input
                    {...campoError("distrito")}
                    maxLength={150}
                    value={distrito}
                    onChange={(event) => setDistrito(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                  {mensajeCampo("distrito")}
                </label>
              )}
              {!esRecojo && (
                <label>
                  Agencia o medio de envío *
                  <input
                    {...campoError("agencia")}
                    value={agencia}
                    onChange={(event) => setAgencia(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                  {mensajeCampo("agencia")}
                </label>
              )}
              {!esRecojo && (
                <label>
                  Agencia de destino (opcional)
                  <input
                    maxLength={150}
                    value={agenciaDestino}
                    onChange={(event) => setAgenciaDestino(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                </label>
              )}
              {!esRecojo && (
                <label>
                  Dirección (opcional)
                  <input
                    maxLength={300}
                    value={direccion}
                    onChange={(event) => setDireccion(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                </label>
              )}
              {!esRecojo && (
                <label>
                  Referencia (opcional)
                  <input value={referencia} onChange={(event) => setReferencia(event.target.value)} disabled={!puedeGuardar} />
                </label>
              )}
              <label>
                Correo (opcional)
                <input
                  {...campoError("correo")}
                  type="email"
                  value={correo}
                  onChange={(event) => setCorreo(event.target.value)}
                  disabled={!puedeGuardar}
                />
                {mensajeCampo("correo")}
              </label>
              {!esRecojo && (
                <label>
                  Clave de recojo (opcional)
                  <input
                    maxLength={60}
                    value={codigoRecojo}
                    onChange={(event) => setCodigoRecojo(event.target.value)}
                    disabled={!puedeGuardar}
                  />
                </label>
              )}
              {puedeGuardar && confirmacionReemplazable && datos && hayCambios && (
                <p className={styles.avisoBloqueo}>
                  La confirmación del pedido ya está aceptada. Si cambias la persona que recibe, el teléfono, el lugar, la provincia, el
                  distrito o la modalidad, la confirmación se reemplaza: habrá que emitir otra y registrar una nueva aceptación, y el pedido no avanza
                  hasta entonces. Llenar un dato que estaba vacío no la reemplaza.
                </p>
              )}
              {puedeGuardar && (comercialCerrado || entregaEnAgencia || confirmacionReemplazable) && datos && hayCambios && (
                <label>
                  Motivo del cambio{" "}
                  <input
                    {...campoError("motivoCambio")}
                    maxLength={500}
                    value={motivoCambio}
                    onChange={(event) => setMotivoCambio(event.target.value)}
                    placeholder="Explica el cambio de entrega"
                  />
                  {mensajeCampo("motivoCambio")}
                </label>
              )}
              {corrigiendoEntrega && (
                <label className={styles.confirmacionCorreccion}>
                  <input
                    {...campoError("correccionCoordinada")}
                    type="checkbox"
                    checked={correccionCoordinada}
                    onChange={(event) => setCorreccionCoordinada(event.target.checked)}
                  />{" "}
                  <span>Confirmo que coordiné la corrección con Despacho y la agencia.{mensajeCampo("correccionCoordinada")}</span>
                </label>
              )}
              {corrigiendoEntrega && (
                <button className={styles.secondary} type="button" onClick={cancelarCorreccion} disabled={pendiente}>
                  Cancelar corrección
                </button>
              )}
              {Object.values(erroresCampos).some(Boolean) && (
                <p className={styles.errorFormulario} role="alert">
                  Revisa los campos marcados antes de guardar.
                </p>
              )}
              {mensaje && (
                <p
                  className={mensaje.error ? styles.mensajeFormularioError : styles.mensajeFormularioExito}
                  role={mensaje.error ? "alert" : "status"}
                >
                  {mensaje.error ? <AlertTriangle size={19} aria-hidden="true" /> : <CheckCircle2 size={19} aria-hidden="true" />}
                  <span>{mensaje.texto}</span>
                </p>
              )}
              {puedeGuardar && (
                <button className={styles.primary} disabled={pendiente} type="submit">
                  {pendiente ? "Guardando..." : corrigiendoEntrega ? "Guardar corrección" : "Guardar datos"}
                </button>
              )}
            </form>
          </section>
        ) : (
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2>Datos registrados por Recepción</h2>
                <p>Consulta la información necesaria para la entrega.</p>
              </div>
              <span className={styles.readonly}>Solo lectura</span>
            </div>
            {!datosCompletos || envioNoHabilitado ? (
              <p className={styles.estadoVacio}>
                {envioNoHabilitado
                  ? "Recepción debe verificar el pago y habilitar el envío antes de que puedas gestionarlo."
                  : "Recepción debe completar los datos de entrega antes de que puedas atender el pedido."}
              </p>
            ) : (
              datos && (
                <>
                  <div className={styles.modalidadResumen}>
                    <Truck size={19} aria-hidden="true" />
                    <div>
                      <small>Modalidad de entrega</small>
                      <strong>
                        {recojoRegistrado ? "Recojo en local" : datos.modalidad === "ENVIO_LOCAL" ? "Envío local" : "Envío a provincia"}
                      </strong>
                    </div>
                  </div>
                  <dl className={styles.datosLectura}>
                    <div>
                      <dt>{recojoRegistrado ? "Persona autorizada" : "Destinatario"}</dt>
                      <dd>{datos.nombreCompleto || "No registrado"}</dd>
                    </div>
                    <div>
                      <dt>DNI</dt>
                      <dd>{datos.dni || "No registrado"}</dd>
                    </div>
                    <div>
                      <dt>Celular</dt>
                      <dd>{datos.celular || "No registrado"}</dd>
                    </div>
                    {datos.correo && (
                      <div>
                        <dt>Correo</dt>
                        <dd>{datos.correo}</dd>
                      </div>
                    )}
                    {!recojoRegistrado && (
                      <>
                        <div>
                          <dt>Departamento</dt>
                          <dd>{datos.departamento || "No registrado"}</dd>
                        </div>
                        <div>
                          <dt>Provincia</dt>
                          <dd>{datos.provincia || "No registrado"}</dd>
                        </div>
                        <div>
                          <dt>Distrito</dt>
                          <dd>{datos.distrito || "No registrado"}</dd>
                        </div>
                        <div>
                          <dt>Agencia o medio de envío</dt>
                          <dd>{datos.agencia || "No registrado"}</dd>
                        </div>
                        {datos.agenciaDestino && (
                          <div>
                            <dt>Agencia de destino</dt>
                            <dd>{datos.agenciaDestino}</dd>
                          </div>
                        )}
                        {datos.direccion && (
                          <div>
                            <dt>Dirección</dt>
                            <dd>{datos.direccion}</dd>
                          </div>
                        )}
                        {datos.referencia && (
                          <div>
                            <dt>Referencia</dt>
                            <dd>{datos.referencia}</dd>
                          </div>
                        )}
                        {datos.codigoRecojo && (
                          <div>
                            <dt>Clave de recojo</dt>
                            <dd>{datos.codigoRecojo}</dd>
                          </div>
                        )}
                      </>
                    )}
                  </dl>
                </>
              )
            )}
          </section>
        )}
        {rol !== "RECEPCIONISTA" && (
          <RegistroDespacho
            rol={rol}
            pedidoEstado={pedidoEstado}
            datos={datos}
            numeroGuia={numeroGuia}
            recojoRegistrado={recojoRegistrado}
            puedeOperar={puedeOperar}
            datosCompletos={datosCompletos}
            comercialCerrado={comercialCerrado}
            guia={guia}
            onGuia={setGuia}
            costoEnvio={costoEnvio}
            onCostoEnvio={setCostoEnvio}
            pagoEnvio={pagoEnvio}
            onPagoEnvio={setPagoEnvio}
            entregaAgenciaConfirmada={entregaAgenciaConfirmada}
            onEntregaAgenciaConfirmada={setEntregaAgenciaConfirmada}
            mensajeEnvio={mensajeEnvio}
            pendiente={pendiente}
            onGuardarEnvio={solicitarGuardarEnvio}
          />
        )}
      </div>

      <div className={styles.lateral}>
        {regalo?.tieneRegalos && (
          <RegaloEntrega
            pedidoId={pedidoId}
            regalo={regalo}
            puedeEditar={puede(rol, "entrega.regalo") && pedidoEstado !== "ENTREGADO" && pedidoEstado !== "CANCELADO"}
          />
        )}
        <SeguimientoEntrega
          pedidoEstado={pedidoEstado}
          datos={datos}
          enEntrega={enEntrega}
          pedidoEntregado={pedidoEntregado}
          recojoRegistrado={recojoRegistrado}
          entregaEnAgencia={entregaEnAgencia}
          puedeOperar={puedeOperar}
          puedeConfirmar={puedeConfirmar}
          motivoEntregaBloqueada={motivoEntregaBloqueada}
          mensajeSeguimiento={mensajeSeguimiento}
          mostrarMensaje={!confirmandoRecojo && confirmacionEnvio !== "cliente"}
          pendiente={pendiente}
          onConfirmarEntrega={iniciarConfirmacion}
        />
      </div>
      {registrandoPago && puedeCobrarRecojo && saldoPendiente && (
        <PagoRecojo
          pedidoId={pedidoId}
          saldo={saldoPendiente}
          onClose={() => setRegistrandoPago(false)}
          onRegistrado={() => {
            setRegistrandoPago(false);
            setPagoRegistrado(true);
          }}
        />
      )}
      <ModalConfirmacion
        isOpen={confirmandoRecojo}
        onClose={() => setConfirmandoRecojo(false)}
        onConfirm={() => {
          if (!datos?.nombreCompleto || !datos.dni) {
            setErrorConfirmacion("Recepción debe registrar primero a la persona autorizada y su DNI.");
            return;
          }
          if (!documentoVerificado) {
            setErrorConfirmacion("Confirma que verificaste el DNI antes de entregar.");
            return;
          }
          setErrorConfirmacion(null);
          confirmarEntrega(datos.dni);
        }}
        title="Confirmar recojo en local"
        description={
          <>
            <p>
              Persona autorizada: <strong>{datos?.nombreCompleto || "Sin registrar"}</strong>
              <br />
              DNI: <strong>{datos?.dni || "Sin registrar"}</strong>
            </p>
            <label>
              <input type="checkbox" checked={documentoVerificado} onChange={(event) => setDocumentoVerificado(event.target.checked)} />{" "}
              Verifiqué el DNI de la persona autorizada.
            </label>
            {errorConfirmacion && <p role="alert">{errorConfirmacion}</p>}
            {mensajeSeguimiento?.error && (
              <p role="alert" className={styles.mensajeEnvioError}>
                {mensajeSeguimiento.texto}
              </p>
            )}
          </>
        }
        confirmText="Confirmar entrega"
        isPending={pendiente}
      />
      <ModalConfirmacion
        isOpen={confirmacionEnvio !== null}
        onClose={() => setConfirmacionEnvio(null)}
        onConfirm={() => {
          const accion = confirmacionEnvio;
          if (accion === "agencia") {
            setConfirmacionEnvio(null);
            guardarEnvio(false);
          }
          if (accion === "cliente") confirmarEntrega();
        }}
        title={confirmacionEnvio === "agencia" ? "Confirmar entrega a la agencia" : "Confirmar recepción del cliente"}
        description={
          confirmacionEnvio === "agencia" ? (
            `¿Confirmas que el paquete del pedido ${pedidoCodigo} fue entregado a la agencia? Se guardarán los datos de envío ingresados.`
          ) : (
            <>
              <p>¿Confirmas que el cliente recibió el pedido {pedidoCodigo}? El pedido pasará a Entregado.</p>
              {mensajeSeguimiento?.error && (
                <p role="alert" className={styles.mensajeEnvioError}>
                  {mensajeSeguimiento.texto}
                </p>
              )}
            </>
          )
        }
        confirmText={confirmacionEnvio === "agencia" ? "Confirmar despacho" : "Confirmar entrega"}
        isPending={pendiente}
      />
    </main>
  );
}
