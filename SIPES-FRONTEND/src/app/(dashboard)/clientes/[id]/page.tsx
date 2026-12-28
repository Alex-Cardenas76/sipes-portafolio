import { notFound } from "next/navigation";
import { getCliente } from "@/lib/clientes/api";
import { getUserFromToken } from "@/lib/auth/session";
import { ClienteDetalleView } from "@/features/clientes/components/ClienteDetalleView";

export const dynamic = "force-dynamic";

interface ClientePageProps {
  params: Promise<{ id: string }>;
}

export default async function ClientePage({ params }: ClientePageProps) {
  const { id } = await params;
  const usuario = await getUserFromToken();

  let cliente;
  try {
    cliente = await getCliente(id);
  } catch {
    return notFound();
  }

  if (!cliente) return notFound();

  return (
    <main>
      <ClienteDetalleView cliente={cliente} rol={usuario?.rol ?? null} />
    </main>
  );
}
