import { redirect } from "next/navigation";
import { getTarifas, getTiposProducto, getTallas, getAtributos } from "@/lib/catalogos/api";
import { getUserFromToken } from "@/lib/auth/session";
import { TarifasView } from "@/features/catalogos/components/TarifasView";
export default async function PaginaTarifas() {
  const [usuario, tarifas, productos, tallas, atributos] = await Promise.all([
    getUserFromToken(),
    getTarifas(),
    getTiposProducto(),
    getTallas(),
    getAtributos(),
  ]);
  if (usuario?.rol !== "ADMINISTRADOR" && usuario?.rol !== "RECEPCIONISTA") redirect("/pedidos");
  return (
    <main className="space-y-5 p-6">
      <h1 className="text-2xl font-bold">Tarifas</h1>
      <TarifasView
        tarifas={tarifas}
        productos={productos}
        tallas={tallas}
        atributos={atributos}
        puedeEditar={usuario?.rol === "ADMINISTRADOR"}
      />
    </main>
  );
}
