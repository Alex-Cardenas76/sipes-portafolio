import { mockupsDePreparacion } from "@/features/preparacion/api/mockups-referencia";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; versionId: string }> }) {
  try {
    const { id, versionId } = await params;
    const resultado = await mockupsDePreparacion(id);
    const mockup = resultado.mockups.find((item) => item.id === versionId);
    if (!resultado.disponible || !mockup?.url) return new Response("Mockup no disponible", { status: 404 });
    const imagen = await fetch(mockup.url, { cache: "no-store" });
    if (!imagen.ok || !imagen.body) return new Response("No se pudo descargar la imagen", { status: 502 });
    const tipo = imagen.headers.get("content-type") ?? "application/octet-stream";
    const extension = tipo.includes("png") ? "png" : tipo.includes("webp") ? "webp" : "jpg";
    return new Response(imagen.body, { headers: { "Content-Type": tipo, "Content-Disposition": `attachment; filename="mockup-v${mockup.numero}.${extension}"`, "Cache-Control": "private, no-store" } });
  } catch {
    return new Response("No se pudo descargar el mockup", { status: 502 });
  }
}
