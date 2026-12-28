import { getConfirmacion, getPdfConfirmacion } from "@/features/comercial/api/confirmaciones.api";
import { SipesApiError } from "@/lib/api/http";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const [confirmacion, { url }] = await Promise.all([
      getConfirmacion(id),
      getPdfConfirmacion(id),
    ]);
    const archivo = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!archivo.ok) {
      return Response.json({ message: "No se pudo leer el PDF guardado. Intenta de nuevo." }, { status: 502 });
    }
    const bytes = await archivo.arrayBuffer();
    const encabezado = new TextDecoder().decode(bytes.slice(0, 5));
    const cierre = new TextDecoder().decode(bytes.slice(-1024)).trimEnd();
    if (encabezado !== "%PDF-" || !/startxref\s+\d+\s+%%EOF$/.test(cierre)) {
      return Response.json(
        { code: "PDF_INCOMPLETO", message: "El archivo emitido está incompleto." },
        { status: 502 },
      );
    }

    return new Response(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Confirmacion-v${confirmacion.version}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return error instanceof SipesApiError
      ? Response.json({ message: error.message }, { status: error.status })
      : Response.json({ message: "No se pudo descargar el PDF de la confirmación." }, { status: 502 });
  }
}
