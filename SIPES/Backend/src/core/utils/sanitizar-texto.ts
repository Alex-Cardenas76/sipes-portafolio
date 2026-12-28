/**
 * Sanitiza texto libre antes de persistirlo (observaciones, motivos, notas,
 * nombres en prenda, etc.). Elimina cualquier tag HTML/script y devuelve
 * texto plano: estos campos nunca necesitan markup, solo texto.
 *
 * Implementación propia (sin dependencia externa) a propósito: una librería
 * de sanitización completa está pensada para HTML grande y arbitrario; acá
 * el caso es mucho más acotado — cadenas cortas que nunca deben llevar
 * markup — y una dependencia externa trae su propio costo de mantenimiento
 * y, en este repo, un conflicto real de ESM/CommonJS con Jest.
 *
 * No valida longitud ni formato — eso sigue siendo responsabilidad de los
 * DTOs con class-validator. Esto es defensa en profundidad contra XSS si
 * el valor llega a renderizarse sin escapar en algún consumidor futuro
 * (PDF, export, panel admin externo), no un sustituto de la validación.
 */
export function sanitizarTexto<T extends string | null | undefined>(valor: T): T {
  if (typeof valor !== 'string') return valor;

  let limpio: string = valor;
  let anterior: string;
  // Repetir hasta que no queden tags: cubre intentos de evasión con
  // etiquetas anidadas o rotas (ej. "<<script>script>").
  do {
    anterior = limpio;
    limpio = limpio.replace(/<[^>]*>/g, '');
  } while (limpio !== anterior);

  return limpio.trim() as T;
}
