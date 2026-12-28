"use client";

import type { DocumentoProforma } from "../api/documento-proforma";
import { VistaPreviaPdf } from "./VistaPreviaPdf";

export function ProformaVistaPrevia({ documento }: { documento: DocumentoProforma }) {
  const esBorrador = documento.estado === "BORRADOR";
  return (
    <VistaPreviaPdf
      generar={async () => (await import("../pdf/generarPdf")).generarPdfProforma(documento)}
      nombreArchivo={`Proforma-${documento.codigoPedido}-v${documento.version}${esBorrador ? "-borrador" : ""}.pdf`}
      tituloMarco={`Vista previa de la proforma ${documento.codigoPedido}`}
      ayuda={`Así se verá el PDF para el cliente.${esBorrador ? ' Mientras sea borrador lleva la marca "BORRADOR" y no tiene número de cotización.' : ""}`}
    />
  );
}
