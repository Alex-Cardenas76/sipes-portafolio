export const LARGO_MINIMO_CONTRASENA = 10;
export const LARGO_MAXIMO_CONTRASENA = 72;

export const TEXTO_REGLA_CONTRASENA = `Entre ${LARGO_MINIMO_CONTRASENA} y ${LARGO_MAXIMO_CONTRASENA} caracteres`;

export function validarContrasena(valor: string): string | null {
  if (valor.length < LARGO_MINIMO_CONTRASENA) {
    return `La contraseña debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`;
  }
  if (valor.length > LARGO_MAXIMO_CONTRASENA) {
    return `La contraseña no puede superar los ${LARGO_MAXIMO_CONTRASENA} caracteres.`;
  }
  return null;
}
