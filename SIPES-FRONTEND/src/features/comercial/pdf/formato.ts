const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** "2026-09-11" → "11 de Septiembre del 2026". Sin pasar por Date para no mover el día por zona horaria. */
export function fechaLarga(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split("-").map(Number);
  if (!anio || !mes || !dia || !MESES[mes - 1]) return iso;
  return `${dia} de ${MESES[mes - 1]} del ${anio}`;
}

/** "1481.00" → "S/1,481"; "382.50" → "S/382.50". Quita los ceros de los enteros, como en las proformas actuales. */
export function dinero(valor: string | number): string {
  const numero = typeof valor === "number" ? valor : Number(valor);
  if (!Number.isFinite(numero)) return `S/${valor}`;
  const entero = Number.isInteger(numero);
  const texto = Math.abs(numero).toLocaleString("en-US", { minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: 2 });
  return numero < 0 ? `-S/${texto}` : `S/${texto}`;
}

/** "50.00" → "50%"; "7.50" → "7.5%". */
export function porcentaje(valor: string | number | null | undefined): string {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "";
  return `${numero.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}
