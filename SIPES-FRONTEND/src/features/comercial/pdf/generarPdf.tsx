import type { DocumentoConfirmacion } from "../api/confirmaciones.api";
import type { DocumentoProforma } from "../api/documento-proforma";

const LIMITE_MS = 30_000;

async function conLimite(construir: () => Promise<Blob>): Promise<Blob> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(
      () => rechazar(new Error("El PDF tardó demasiado en generarse. Recarga la página e inténtalo de nuevo.")),
      LIMITE_MS,
    );
  });
  try {
    return await Promise.race([construir(), limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

export function generarPdfProforma(documento: DocumentoProforma): Promise<Blob> {
  return conLimite(async () => {
    const [{ pdf }, { ProformaPdf }, { registrarFuentes }] = await Promise.all([
      import("@react-pdf/renderer"),
      import("./ProformaPdf"),
      import("./tema"),
    ]);
    const origen = window.location.origin;
    registrarFuentes(origen);
    return pdf(<ProformaPdf documento={documento} origen={origen} />).toBlob();
  });
}

const ANCHO_MAXIMO_IMAGEN = 800;
const LIMITE_IMAGENES_MS = 12_000;

/**
 * Redibuja la imagen como JPG liviano. react-pdf decodifica cada PNG píxel por píxel en el hilo principal (con mockups grandes
 * congela la pestaña), mientras que un JPG solo lo incrusta.
 */
async function normalizarImagen(dataUri: string): Promise<string | null> {
  try {
    // Se carga con <img> y no con fetch: la política de seguridad (connect-src 'self') bloquea fetch sobre data:.
    const imagen = new Image();
    imagen.src = dataUri;
    await imagen.decode();
    const escala = Math.min(1, ANCHO_MAXIMO_IMAGEN / imagen.naturalWidth);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
    lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
    const contexto = lienzo.getContext("2d");
    if (!contexto) return null;
    contexto.fillStyle = "#FFFFFF";
    contexto.fillRect(0, 0, lienzo.width, lienzo.height);
    contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL("image/jpeg", 0.88);
  } catch {
    return null;
  }
}

async function pedirImagenesDisenos(versionIds: string[]): Promise<Record<string, string | null>> {
  const { actionImagenesDisenosConfirmacion } = await import("../actions/confirmaciones.actions");
  const crudas = await actionImagenesDisenosConfirmacion(versionIds);
  const entradas = await Promise.all(
    Object.entries(crudas).map(async ([versionId, dataUri]) => [versionId, dataUri ? await normalizarImagen(dataUri) : null] as const),
  );
  return Object.fromEntries(entradas);
}

/**
 * Pide las imágenes de los diseños aprobados justo antes de generar, porque el enlace temporal caduca.
 * Si tardan demasiado o fallan, el PDF se genera igual y esos diseños muestran un texto en lugar de la imagen.
 */
async function cargarImagenesDisenos(documento: DocumentoConfirmacion): Promise<Record<string, string | null>> {
  const versionIds = (documento.grupos ?? []).flatMap((grupo) => grupo.disenos.flatMap((diseno) => (diseno.versionId ? [diseno.versionId] : [])));
  if (versionIds.length === 0) return {};
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<Record<string, string | null>>((resolver) => {
    temporizador = setTimeout(() => resolver({}), LIMITE_IMAGENES_MS);
  });
  try {
    return await Promise.race([pedirImagenesDisenos(versionIds).catch(() => ({})), limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

export function generarPdfConfirmacion(
  documento: DocumentoConfirmacion,
  modo: "vista-previa" | "emision" = "vista-previa",
): Promise<Blob> {
  return conLimite(async () => {
    const [{ pdf }, { ConfirmacionPdf }, { registrarFuentes }, imagenes] = await Promise.all([
      import("@react-pdf/renderer"),
      import("./ConfirmacionPdf"),
      import("./tema"),
      cargarImagenesDisenos(documento),
    ]);
    const origen = window.location.origin;
    registrarFuentes(origen);
    return pdf(
      <ConfirmacionPdf
        documento={documento}
        origen={origen}
        imagenes={imagenes}
        mostrarMarcaBorrador={modo === "vista-previa" && documento.estado === "BORRADOR"}
      />,
    ).toBlob();
  });
}
