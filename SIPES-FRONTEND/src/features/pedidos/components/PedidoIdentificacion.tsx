"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import type { PedidoDetalle } from "../types/pedido";
import { formatDate } from "@/lib/format/date";
import { ModalEditarPedido } from "./ModalEditarPedido";
import styles from "./pedidos.module.css";

interface PedidoIdentificacionProps {
  pedido: PedidoDetalle;
  puedeEditar?: boolean;
  responsables?: Array<{ id: string; nombre: string }>;
  contactos?: Array<{ id: string; nombreCompleto: string }>;
  disenadores?: Array<{ id: string; nombre: string }>;
}

export function PedidoIdentificacion({
  pedido,
  puedeEditar = false,
  responsables = [],
  contactos = [],
  disenadores = [],
}: PedidoIdentificacionProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);

  return (
    <section className={`${styles.sectionBlock} ${styles.sectionBlockCompacta}`}>
      <div className={styles.sectionHeaderRow}>
        <div className={styles.sectionTitleRow}>
          <span className={styles.cardIcon}>
            <FileText size={16} />
          </span>
          <h2 className={styles.sectionTitle}>Identificación</h2>
        </div>
        <button
          type="button"
          className={styles.cardActionGhost}
          onClick={() => setIsEditOpen(true)}
          disabled={!puedeEditar}
          title="Modificar fecha de entrega u observaciones"
        >
          Editar
        </button>
      </div>

      <dl className={styles.idFields}>
        <div className={styles.idGrupo}>
          <h3 className={styles.idGrupoTitulo}>Pedido</h3>
          <div className={styles.idGrupoCampos}>
            <div>
              <dt>N° de pedido</dt>
              <dd className={styles.code}>{pedido.codigo}</dd>
            </div>
            <div>
              <dt>Fecha de registro</dt>
              <dd suppressHydrationWarning>{formatDate(pedido.fechaPedido)}</dd>
            </div>
            <div>
              <dt>Fecha de entrega pactada</dt>
              <dd suppressHydrationWarning>{formatDate(pedido.fechaCompromiso)}</dd>
            </div>
            <div>
              <dt>Proyecto</dt>
              <dd className={pedido.nombreProyecto ? undefined : styles.valueMuted}>{pedido.nombreProyecto || "Sin nombre"}</dd>
            </div>
            <div>
              <dt>Código anterior</dt>
              <dd className={pedido.codigoLegado ? undefined : styles.valueMuted}>{pedido.codigoLegado || "No registrado"}</dd>
            </div>
            <div>
              <dt>Deporte</dt>
              <dd className={pedido.deporte ? undefined : styles.valueMuted}>{pedido.deporte || "No registrado"}</dd>
            </div>
            <div>
              <dt>Vendedor externo</dt>
              <dd className={pedido.vendedorExterno ? undefined : styles.valueMuted}>{pedido.vendedorExterno || "No registrado"}</dd>
            </div>
          </div>
        </div>
        <div className={styles.idGrupo}>
          <h3 className={styles.idGrupoTitulo}>Cliente</h3>
          <div className={styles.idGrupoCampos}>
            <div>
              <dt>Cliente</dt>
              <dd>{pedido.cliente.nombreFacturacion}</dd>
            </div>
            <div>
              <dt>Documento</dt>
              <dd>{pedido.cliente.numeroDocumento ?? "No registrado"}</dd>
            </div>
            <div>
              <dt>Contacto</dt>
              <dd className={pedido.contactoCliente ? undefined : styles.valueMuted}>
                {pedido.contactoCliente?.nombreCompleto || "No registrado"}
              </dd>
            </div>
            <div>
              <dt>Teléfono de contacto</dt>
              <dd className={pedido.contactoCliente?.telefono ? undefined : styles.valueMuted}>
                {pedido.contactoCliente?.telefono || "No registrado"}
              </dd>
            </div>
          </div>
        </div>
        <div className={styles.idGrupo}>
          <h3 className={styles.idGrupoTitulo}>Equipo</h3>
          <div className={styles.idGrupoCampos}>
            <div>
              <dt>Responsable</dt>
              <dd>{pedido.responsableInterno.nombre}</dd>
            </div>
            <div>
              <dt>Diseñador</dt>
              <dd className={pedido.disenador ? undefined : styles.valueMuted}>{pedido.disenador?.nombre || "Sin asignar"}</dd>
            </div>
            <div>
              <dt>Diseñador de apoyo</dt>
              <dd className={pedido.coDisenador ? undefined : styles.valueMuted}>{pedido.coDisenador?.nombre || "Sin asignar"}</dd>
            </div>
          </div>
        </div>
        {pedido.indicacionesCliente && (
          <div className={styles.idFieldAncho}>
            <dt>Indicaciones del cliente</dt>
            <dd>{pedido.indicacionesCliente}</dd>
          </div>
        )}
        {pedido.observaciones && (
          <div className={styles.idFieldAncho}>
            <dt>Observaciones</dt>
            <dd>{pedido.observaciones}</dd>
          </div>
        )}
      </dl>

      {isEditOpen && (
        <ModalEditarPedido
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          pedido={pedido}
          responsables={responsables}
          contactos={contactos}
          disenadores={disenadores}
        />
      )}
    </section>
  );
}
