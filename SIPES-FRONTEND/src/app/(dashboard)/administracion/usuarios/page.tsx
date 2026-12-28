import { puede } from "@/lib/auth/permisos";
import { getUserFromToken } from "@/lib/auth/session";
import { getUsuarios } from "@/features/usuarios/api/usuarios.api";
import { UsuariosView } from "@/features/usuarios/components/UsuariosView";
import { loadData } from "@/lib/api/loadData";

export const dynamic = "force-dynamic";

interface UsuariosPageProps {
  searchParams: Promise<{ rol?: string }>;
}

export default async function UsuariosPage({ searchParams }: UsuariosPageProps) {
  const usuario = await getUserFromToken();
  if (!puede(usuario?.rol, "usuario.administrar")) {
    return (
      <main>
        <div role="alert">Acceso restringido: solo Administración puede gestionar usuarios.</div>
      </main>
    );
  }
  const params = await searchParams;
  const rol = params.rol && params.rol !== "TODOS" ? params.rol : undefined;
  const { data, error } = await loadData(() => getUsuarios(rol));

  return (
    <main>
      <header className="pageHeader">
        <div>
          <h1>Gestión de Usuarios</h1>
          <p>
            Administración de cuentas de acceso, roles operativos y personal de taller en SIPES.
          </p>
        </div>
      </header>

      <UsuariosView usuarios={data ?? []} error={error} rolInicial={rol ?? "TODOS"} />
    </main>
  );
}
