"use client";

import { CampoFecha } from "@/components/ui/CampoFecha";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import { CampoSugerencias } from "@/components/ui/Select/CampoSugerencias";
import { z } from "zod";
import { useIsClient } from "@/lib/useIsClient";
import { actionCrearPedido } from "../actions/pedidos.actions";
import { SeccionFormulario } from "./SeccionFormulario";
import styles from "./pedidos.module.css";

export interface ClienteOpcion {
  id: string;
  nombre: string;
  tipo: string;
  contactos: Array<{ id: string; nombreCompleto: string; telefono: string | null; email: string | null }>;
}

interface ModalNuevoPedidoProps {
  isOpen: boolean;
  onClose: () => void;
  clientesIniciales: ClienteOpcion[];
  responsables?: Array<{ id: string; nombre: string }>;
  disenadores?: Array<{ id: string; nombre: string }>;
  esAdministrador: boolean;
}

const esquema = z.object({
  clienteId: z.string().min(1, "Selecciona un cliente."),
  fechaCompromiso: z.string().optional(),
  fechaPedido: z.string().optional(),
  disenadorId: z.string().optional(),
  coDisenadorId: z.string().optional(),
});

export function ModalNuevoPedido({
  isOpen,
  onClose,
  clientesIniciales,
  responsables = [],
  disenadores = [],
  esAdministrador,
}: ModalNuevoPedidoProps) {
  const isClient = useIsClient();
  const router = useRouter();
  const [clienteId, setClienteId] = useState(clientesIniciales[0]?.id ?? "");
  const [contactoClienteId, setContactoClienteId] = useState("");
  const [responsableInternoId, setResponsableInternoId] = useState("");
  const [fechaCompromiso, setFechaCompromiso] = useState("");
  const [fechaPedido, setFechaPedido] = useState("");
  const [codigoLegado, setCodigoLegado] = useState("");
  const [nombreProyecto, setNombreProyecto] = useState("");
  const [deporte, setDeporte] = useState("");
  const [vendedorExterno, setVendedorExterno] = useState("");
  const [disenadorId, setDisenadorId] = useState("");
  const [coDisenadorId, setCoDisenadorId] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [indicacionesCliente, setIndicacionesCliente] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const cliente = clientesIniciales.find((item) => item.id === clienteId);
  const fechaMinima = new Date().toISOString().slice(0, 10);

  if (!isOpen || !isClient) return null;

  function resetear() {
    setClienteId(clientesIniciales[0]?.id ?? "");
    setContactoClienteId("");
    setResponsableInternoId("");
    setFechaCompromiso("");
    setFechaPedido("");
    setCodigoLegado("");
    setNombreProyecto("");
    setDeporte("");
    setVendedorExterno("");
    setDisenadorId("");
    setCoDisenadorId("");
    setObservaciones("");
    setIndicacionesCliente("");
    setError(null);
    setErroresCampo({});
    onClose();
  }

  function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validacion = esquema.safeParse({ clienteId, fechaCompromiso, fechaPedido, disenadorId, coDisenadorId });
    if (!validacion.success) {
      setError(validacion.error.issues[0]?.message ?? "Revisa los datos ingresados.");
      return;
    }
    if (fechaPedido && fechaPedido > fechaMinima) {
      setError("La fecha del pedido no puede ser futura.");
      return;
    }
    if (fechaCompromiso && fechaPedido && fechaCompromiso <= fechaPedido) {
      setError("La fecha de compromiso debe ser posterior a la fecha del pedido.");
      return;
    }
    if (coDisenadorId && (!disenadorId || coDisenadorId === disenadorId)) {
      setError("El diseñador de apoyo debe ser distinto del diseñador principal.");
      return;
    }


    setError(null);
    setErroresCampo({});
    startTransition(async () => {
      const resultado = await actionCrearPedido({
        clienteId,
        contactoClienteId: contactoClienteId || undefined,
        responsableInternoId: responsableInternoId || undefined,
        fechaCompromiso: fechaCompromiso || undefined,
        fechaPedido: esAdministrador ? fechaPedido || undefined : undefined,
        codigoLegado,
        nombreProyecto,
        deporte,
        vendedorExterno,
        disenadorId: disenadorId || undefined,
        coDisenadorId: coDisenadorId || undefined,
        observaciones,
        indicacionesCliente,
      });

      if (!resultado.ok || !resultado.pedido) {
        setError(resultado.error ?? "No se pudo crear el pedido.");
        setErroresCampo(resultado.erroresPorCampo ?? {});
        return;
      }

      resetear();
      router.push(`/pedidos/${resultado.pedido.id}`);
    });
  }

  function errorCampo(nombre: string) {
    return erroresCampo[nombre] ? <small className={styles.formError}>{erroresCampo[nombre]}</small> : null;
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div className={styles.modalPedido} onClick={(event) => event.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h3 className={styles.modalTitle}>Nuevo pedido</h3>
            <p className={styles.modalSubtitle}>Registra la orden inicial con sus datos operativos.</p>
          </div>
          <button type="button" className={styles.modalCloseButton} onClick={resetear} aria-label="Cerrar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {error && (
          <div className={styles.modalErrorBanner} role="alert">
            {error}
          </div>
        )}
        <form onSubmit={enviar} className={styles.modalPedidoForm}>
          <div className={styles.modalPedidoCuerpo}>
            <SeccionFormulario titulo="Cliente y fechas">
              <div className={styles.formField}>
                <label htmlFor="pedido-cliente">Cliente *</label>
                <Select
                  id="pedido-cliente"
                  value={clienteId}
                  onChange={(valor) => {
                    setClienteId(valor);
                    setContactoClienteId("");
                  }}
                  options={[
                    { value: "", label: "Selecciona un cliente" },
                    ...clientesIniciales.map((item) => ({ value: item.id, label: `${item.nombre} - ${item.tipo}` })),
                  ]}
                />
                {errorCampo("clienteId")}
              </div>
              <div className={styles.formField}>
                <label htmlFor="pedido-contacto">Contacto</label>
                <Select
                  id="pedido-contacto"
                  value={contactoClienteId}
                  onChange={setContactoClienteId}
                  options={[
                    { value: "", label: "Sin contacto específico" },
                    ...(cliente?.contactos ?? []).map((item) => ({ value: item.id, label: item.nombreCompleto })),
                  ]}
                />
                {errorCampo("contactoClienteId")}
              </div>
              {esAdministrador && (
                <>
                  <div className={styles.formField}>
                    <label htmlFor="pedido-fecha-registro">Fecha del pedido</label>
                    <CampoFecha
                      id="pedido-fecha-registro"
                      max={fechaMinima}
                      value={fechaPedido}
                      onChange={(event) => setFechaPedido(event.target.value)}
                      className={styles.formInput}
                    />
                    {errorCampo("fechaPedido")}
                  </div>
                </>
              )}
              <div className={styles.formField}>
                <label htmlFor="pedido-fecha-compromiso">Fecha de compromiso</label>
                <CampoFecha
                  id="pedido-fecha-compromiso"
                  min={fechaPedido || fechaMinima}
                  value={fechaCompromiso}
                  onChange={(event) => setFechaCompromiso(event.target.value)}
                  className={styles.formInput}
                />
                {errorCampo("fechaCompromiso")}
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Equipo">
              {esAdministrador && (
                <>
                  <div className={styles.formField}>
                    <label htmlFor="pedido-responsable">Responsable interno</label>
                    <Select
                      id="pedido-responsable"
                      value={responsableInternoId}
                      onChange={setResponsableInternoId}
                      options={[
                        { value: "", label: "Asignación automática" },
                        ...responsables.map((item) => ({ value: item.id, label: item.nombre })),
                      ]}
                    />
                  </div>
                </>
              )}
              <div className={styles.formField}>
                <label htmlFor="pedido-disenador">Diseñador principal</label>
                <Select
                  id="pedido-disenador"
                  value={disenadorId}
                  onChange={setDisenadorId}
                  options={[{ value: "", label: "Sin asignar" }, ...disenadores.map((item) => ({ value: item.id, label: item.nombre }))]}
                />
                {errorCampo("disenadorId")}
              </div>
              <div className={styles.formField}>
                <label htmlFor="pedido-codisenador">Diseñador de apoyo</label>
                <Select
                  id="pedido-codisenador"
                  value={coDisenadorId}
                  onChange={setCoDisenadorId}
                  options={[{ value: "", label: "Sin asignar" }, ...disenadores.map((item) => ({ value: item.id, label: item.nombre }))]}
                />
                {errorCampo("coDisenadorId")}
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Proyecto">
              <div className={styles.formField}>
                <label htmlFor="pedido-proyecto">Nombre del proyecto</label>
                <input
                  id="pedido-proyecto"
                  value={nombreProyecto}
                  onChange={(event) => setNombreProyecto(event.target.value)}
                  className={styles.formInput}
                />
                {errorCampo("nombreProyecto")}
              </div>
              <div className={styles.formField}>
                <label htmlFor="pedido-deporte">Deporte</label>
                <CampoSugerencias
                  id="pedido-deporte"
                  value={deporte}
                  onChange={setDeporte}
                  sugerencias={["fútbol", "vóley", "básquetbol", "futsal", "atletismo", "otro"]}
                  className={styles.formInput}
                />
                {errorCampo("deporte")}
              </div>
            </SeccionFormulario>

            <SeccionFormulario
              titulo="Datos adicionales"
              plegable
              abierta={Boolean(erroresCampo.codigoLegado || erroresCampo.vendedorExterno)}
            >
              <div className={styles.formField}>
                <label htmlFor="pedido-legado">Código legado</label>
                <input
                  id="pedido-legado"
                  value={codigoLegado}
                  onChange={(event) => setCodigoLegado(event.target.value)}
                  className={styles.formInput}
                />
                {errorCampo("codigoLegado")}
              </div>
              <div className={styles.formField}>
                <label htmlFor="pedido-vendedor">Vendedor externo</label>
                <input
                  id="pedido-vendedor"
                  value={vendedorExterno}
                  onChange={(event) => setVendedorExterno(event.target.value)}
                  className={styles.formInput}
                />
                {errorCampo("vendedorExterno")}
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Observaciones">
              <div className={`${styles.formField} ${styles.campoCompleto}`}>
                <textarea
                  id="pedido-observaciones"
                  aria-label="Observaciones"
                  rows={2}
                  value={observaciones}
                  onChange={(event) => setObservaciones(event.target.value)}
                  className={styles.formInput}
                />
                {errorCampo("observaciones")}
              </div>
              <div className={`${styles.formField} ${styles.campoCompleto}`}>
                <label htmlFor="pedido-indicaciones">Indicaciones del cliente</label>
                <textarea
                  id="pedido-indicaciones"
                  rows={2}
                  value={indicacionesCliente}
                  onChange={(event) => setIndicacionesCliente(event.target.value)}
                  className={styles.formInput}
                />
                <small className={styles.formAyuda}>Se imprimen en la confirmación del pedido y no se pueden cambiar cuando el cliente la acepta.</small>
              </div>
            </SeccionFormulario>
          </div>
          <div className={styles.modalPedidoPie}>
            <button type="button" className={styles.modalCancelButton} onClick={resetear} disabled={isPending}>
              Cancelar
            </button>
            <button type="submit" className={styles.modalSubmitButton} disabled={isPending || !clienteId}>
              {isPending ? "Creando..." : "Crear pedido"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
