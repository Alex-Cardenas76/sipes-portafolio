export function dineroACentavos(valor: string): number | null {
  const texto = valor.trim().replace(",", ".");
  const coincidencia = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(texto);
  if (!coincidencia) return null;

  const signo = coincidencia[1] === "-" ? -1 : 1;
  const enteros = Number(coincidencia[2]);
  const decimales = Number((coincidencia[3] ?? "").padEnd(2, "0"));
  const centavos = signo * (enteros * 100 + decimales);

  return Number.isSafeInteger(centavos) ? centavos : null;
}

export function montoValido(valor: string): boolean {
  const centavos = dineroACentavos(valor);
  return centavos !== null && centavos > 0;
}

export function dineroANumero(valor: string): number | null {
  const centavos = dineroACentavos(valor);
  return centavos === null ? null : centavos / 100;
}

export function montoNoSuperaSaldo(monto: string, saldo: string | null): boolean {
  if (saldo === null) return false;
  const montoCentavos = dineroACentavos(monto);
  const saldoCentavos = dineroACentavos(saldo);
  return montoCentavos !== null && saldoCentavos !== null && montoCentavos > 0 && montoCentavos <= saldoCentavos;
}

export interface AvanceDelPago {
  porcentaje: number;
  cubierto: boolean;
  faltante: string;
}

export function avanceDelPago(pagado: string, monto: string, subtotal: string, exigido: string): AvanceDelPago | null {
  const pagadoCentavos = dineroACentavos(pagado);
  const montoCentavos = dineroACentavos(monto);
  const subtotalCentavos = dineroACentavos(subtotal);
  const exigidoCentavos = dineroACentavos(exigido);
  if (pagadoCentavos === null || montoCentavos === null || subtotalCentavos === null || exigidoCentavos === null || subtotalCentavos <= 0) {
    return null;
  }
  const total = pagadoCentavos + montoCentavos;
  return {
    porcentaje: Math.round((total / subtotalCentavos) * 1000) / 10,
    cubierto: total >= exigidoCentavos,
    faltante: (Math.max(0, exigidoCentavos - total) / 100).toFixed(2),
  };
}
