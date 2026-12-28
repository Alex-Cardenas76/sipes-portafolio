import type { ItemProforma } from "../api/comercial.api";
import { ETIQUETA_TIPO_COSTO } from "../utils/costos";
import styles from "./comercial.module.css";

interface ItemMostrado {
  id: string;
  descripcion: string;
  tipo: ItemProforma["tipo"];
  cantidad: number;
  precioUnitario: string;
  subtotal: string;
}

export function TablaItems({ items }: { items: ItemMostrado[] }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Concepto</th>
            <th>Tipo</th>
            <th>Cantidad</th>
            <th>Precio unitario</th>
            <th>Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.descripcion}</strong>
              </td>
              <td>
                <span className={styles.itemBadge}>{ETIQUETA_TIPO_COSTO[item.tipo]}</span>
              </td>
              <td>{item.cantidad}</td>
              <td>S/ {item.precioUnitario}</td>
              <td>
                <strong>S/ {item.subtotal}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
