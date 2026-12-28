"use client";

import { CampoFecha } from "@/components/ui/CampoFecha";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Select } from "@/components/ui/Select/Select";
import { useIsClient } from "@/lib/useIsClient";
import type { PedidoDetalle } from "../types/pedido";
import { actionActualizarCabeceraPedido } from "../actions/pedidos.actions";
import { SeccionFormulario } from "./SeccionFormulario";
import styles from "./pedidos.module.css";

interface ModalEditarPedidoProps {
  isOpen: boolean;
  onClose: () => void;
  pedido: PedidoDetalle;
  responsables?: Array<{ id: string; nombre: string }>;
  contactos?: Array<{ id: string; nombreCompleto: string }>;
  disenadores?: Array<{ id: string; nombre: string }>;
}

export function ModalEditarPedido({
  isOpen,
  onClose,
  pedido,
  responsables = [],
  contactos = [],
  disenadores = [],
}: ModalEditarPedidoProps) {
  const isClient = useIsClient();
  const router = useRouter();
  const [fechaCompromiso, setFechaCompromiso] = useState(pedido.fechaCompromiso?.slice(0, 10) ?? "");
  const [responsableInternoId, setResponsableInternoId] = useState(pedido.responsableInterno.id);
  const [contactoClienteId, setContactoClienteId] = useState(pedido.contactoCliente?.id ?? "");
  const [codigoLegado, setCodigoLegado] = useState(pedido.codigoLegado ?? "");
  const [nombreProyecto, setNombreProyecto] = useState(pedido.nombreProyecto ?? "");
  const [deporte, setDeporte] = useState(pedido.deporte ?? "");
  const [vendedorExterno, setVendedorExterno] = useState(pedido.vendedorExterno ?? "");
  const [disenadorId, setDisenadorId] = useState(pedido.disenador?.id ?? "");
  const [coDisenadorId, setCoDisenadorId] = useState(pedido.coDisenador?.id ?? "");
  const [observaciones, setObservaciones] = useState(pedido.observaciones ?? "");
  const [indicacionesCliente, setIndicacionesCliente] = useState(pedido.indicacionesCliente ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen || !isClient) return null;

  function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fechaCompromiso && fechaCompromiso <= pedido.fechaPedido.slice(0, 10)) {
      setError("La fecha de compromiso debe ser posterior a la fecha del pedido.");
      return;
    }
    if (coDisenadorId && (!disenadorId || coDisenadorId === disenadorId)) {
      setError("El diseñador de apoyo debe ser distinto del diseñador principal.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const resultado = await actionActualizarCabeceraPedido(pedido.id, {
        contactoClienteId: contactoClienteId || null,
        fechaCompromiso: fechaCompromiso || undefined,
        responsableInternoId,
        observaciones,
        codigoLegado,
        nombreProyecto,
        deporte,
        vendedorExterno,
        disenadorId: disenadorId || null,
        coDisenadorId: coDisenadorId || null,
        ...(indicacionesCliente === (pedido.indicacionesCliente ?? "") ? {} : { indicacionesCliente }),
      });
      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo actualizar el pedido.");
        return;
      }
      onClose();
      router.refresh();
    });
  }

  return createPortal(
    <div className={styles.modalBackdrop}>
      <div className={styles.modalPedido} onClick={(event) => event.stopPropagation()}>
        <div className={styles.modalHeader}>
          <div>
            <h3 className={styles.modalTitle}>Editar pedido {pedido.codigo}</h3>
            <p className={styles.modalSubtitle}>Actualiza los datos de identificación y coordinación.</p>
          </div>
          <button type="button" className={styles.modalCloseButton} onClick={onClose} aria-label="Cerrar">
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
            <SeccionFormulario titulo="Contacto y fechas">
              <div className={styles.formField}>
                <label htmlFor="edit-contacto">Contacto</label>
                <Select
                  id="edit-contacto"
                  value={contactoClienteId}
                  onChange={setContactoClienteId}
                  options={[
                    { value: "", label: "Sin contacto" },
                    ...contactos.map((item) => ({ value: item.id, label: item.nombreCompleto })),
                  ]}
                />
              </div>
              <div className={styles.formField}>
                <label htmlFor="edit-fecha">Fecha de compromiso</label>
                <CampoFecha
                  id="edit-fecha"
                  min={pedido.fechaPedido.slice(0, 10)}
                  value={fechaCompromiso}
                  onChange={(event) => setFechaCompromiso(event.target.value)}
                  className={styles.formInput}
                />
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Equipo">
              <div className={styles.formField}>
                <label htmlFor="edit-responsable">Responsable</label>
                <Select
                  id="edit-responsable"
                  value={responsableInternoId}
                  onChange={setResponsableInternoId}
                  options={responsables.map((item) => ({ value: item.id, label: item.nombre }))}
                />
              </div>
              <div className={styles.formField}>
                <label htmlFor="edit-disenador">Diseñador principal</label>
                <Select
                  id="edit-disenador"
                  value={disenadorId}
                  onChange={setDisenadorId}
                  options={[{ value: "", label: "Sin asignar" }, ...disenadores.map((item) => ({ value: item.id, label: item.nombre }))]}
                />
              </div>
              <div className={styles.formField}>
                <label htmlFor="edit-codisenador">Diseñador de apoyo</label>
                <Select
                  id="edit-codisenador"
                  value={coDisenadorId}
                  onChange={setCoDisenadorId}
                  options={[{ value: "", label: "Sin asignar" }, ...disenadores.map((item) => ({ value: item.id, label: item.nombre }))]}
                />
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Proyecto">
              <div className={styles.formField}>
                <label htmlFor="edit-proyecto">Nombre del proyecto</label>
                <input
                  id="edit-proyecto"
                  value={nombreProyecto}
                  onChange={(event) => setNombreProyecto(event.target.value)}
                  className={styles.formInput}
                />
              </div>
              <div className={styles.formField}>
                <label htmlFor="edit-deporte">Deporte</label>
                <input
                  id="edit-deporte"
                  value={deporte}
                  onChange={(event) => setDeporte(event.target.value)}
                  className={styles.formInput}
                />
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Datos adicionales" plegable>
              <div className={styles.formField}>
                <label htmlFor="edit-legado">Código legado</label>
                <input
                  id="edit-legado"
                  value={codigoLegado}
                  onChange={(event) => setCodigoLegado(event.target.value)}
                  className={styles.formInput}
                />
              </div>
              <div className={styles.formField}>
                <label htmlFor="edit-vendedor">Vendedor externo</label>
                <input
                  id="edit-vendedor"
                  value={vendedorExterno}
                  onChange={(event) => setVendedorExterno(event.target.value)}
                  className={styles.formInput}
                />
              </div>
            </SeccionFormulario>

            <SeccionFormulario titulo="Observaciones">
              <div className={`${styles.formField} ${styles.campoCompleto}`}>
                <textarea
                  id="edit-observaciones"
                  aria-label="Observaciones"
                  rows={2}
                  value={observaciones}
                  onChange={(event) => setObservaciones(event.target.value)}
                  className={styles.formInput}
                />
              </div>
              <div className={`${styles.formField} ${styles.campoCompleto}`}>
                <label htmlFor="edit-indicaciones">Indicaciones del cliente</label>
                <textarea
                  id="edit-indicaciones"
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
            <button type="button" className={styles.modalCancelButton} onClick={onClose} disabled={isPending}>
              Cancelar
            </button>
            <button type="submit" className={styles.modalSubmitButton} disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
