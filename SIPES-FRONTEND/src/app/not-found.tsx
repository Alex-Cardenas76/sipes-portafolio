import Link from "next/link";
import { getSessionToken } from "@/lib/auth/session";

export default async function NotFoundPage() {
  const sesion = await getSessionToken();

  return (
    <main style={{ maxWidth: 620, margin: "80px auto", padding: 24 }}>
      <h1>Pedido no encontrado</h1>
      <p>El backend no devolvió un pedido con ese identificador.</p>
      {sesion ? (
        <Link className="primaryButton" href="/pedidos">Volver a pedidos</Link>
      ) : (
        <p>Contacta a tu asesor comercial para solicitar un enlace actualizado.</p>
      )}
    </main>
  );
}
