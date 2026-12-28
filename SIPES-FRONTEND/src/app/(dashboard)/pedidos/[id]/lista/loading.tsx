import { TableSkeleton } from "@/components/ui/TableSkeleton";

export default function ListaLoading() {
  return (
    <main style={{ padding: "1.5rem", maxWidth: "1400px", margin: "0 auto" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <div style={{ height: "2rem", width: "240px", backgroundColor: "#e2e8f0", borderRadius: "0.25rem", marginBottom: "0.5rem" }} />
        <div style={{ height: "1rem", width: "360px", backgroundColor: "#f1f5f9", borderRadius: "0.25rem" }} />
      </div>
      <TableSkeleton rows={8} />
    </main>
  );
}
