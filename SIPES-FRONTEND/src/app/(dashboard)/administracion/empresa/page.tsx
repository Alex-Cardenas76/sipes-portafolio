import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { loadData } from "@/lib/api/loadData";
import { getEmpresa } from "@/features/empresa/api/empresa.api";
import { EmpresaForm } from "@/features/empresa/components/EmpresaForm";

export const dynamic = "force-dynamic";

export default async function PaginaEmpresa() {
  const usuario = await getUserFromToken();
  if (!puede(usuario?.rol, "empresa.editar")) redirect("/pedidos");
  const resultado = await loadData(() => getEmpresa());

  return (
    <main>
      <header className="pageHeader">
        <div>
          <h1>Datos de la empresa</h1>
          <p>Se imprimen en las proformas y en las confirmaciones de pedido.</p>
        </div>
      </header>
      {resultado.error ? (
        <p role="alert">{resultado.error}</p>
      ) : (
        <EmpresaForm key={resultado.data?.modificadaEn ?? "nueva"} empresa={resultado.data} />
      )}
    </main>
  );
}
