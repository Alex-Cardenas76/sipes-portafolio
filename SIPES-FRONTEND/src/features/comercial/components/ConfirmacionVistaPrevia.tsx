"use client";

import type { DocumentoConfirmacion } from "../api/confirmaciones.api";
import { VistaPreviaPdf } from "./VistaPreviaPdf";

export function ConfirmacionVistaPrevia({ documento }: { documento: DocumentoConfirmacion }) {
  const esBorrador = documento.estado === "BORRADOR";
  return (
    <VistaPreviaPdf
      generar={async () => (await import("../pdf/generarPdf")).generarPdfConfirmacion(documento)}
      nombreArchivo={`Confirmacion-${documento.codigoPedido}-v${documento.version}${esBorrador ? "-borrador" : ""}.pdf`}
      tituloMarco={`Vista previa de la confirmación ${documento.codigoPedido}`}
      ayuda={esBorrador
        ? 'La vista previa lleva la marca "BORRADOR".'
        : "Genera una copia a partir de los datos de la confirmación."}
    />
  );
}
