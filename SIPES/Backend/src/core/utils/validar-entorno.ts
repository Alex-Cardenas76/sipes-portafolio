const SECRETOS_DE_EJEMPLO = ['sublitex-dev-secret-change-in-production'];

export function problemasDeEntornoProduccion(entorno: NodeJS.ProcessEnv): string[] {
  const problemas: string[] = [];
  const secreto = entorno.JWT_SECRET ?? '';
  if (secreto.length < 32 || SECRETOS_DE_EJEMPLO.includes(secreto)) {
    problemas.push('JWT_SECRET debe ser una cadena aleatoria de al menos 32 caracteres y distinta del valor de ejemplo.');
  }
  const origenes = (entorno.CORS_ORIGINS || '').split(',').map((origen) => origen.trim());
  if (origenes.includes('*')) {
    problemas.push('CORS_ORIGINS no puede ser "*" en producción; indica los dominios del frontend separados por comas.');
  }
  return problemas;
}

export function validarEntorno(entorno: NodeJS.ProcessEnv = process.env) {
  if (entorno.NODE_ENV !== 'production') return;
  const problemas = problemasDeEntornoProduccion(entorno);
  if (problemas.length) throw new Error(`Configuración insegura para producción:\n- ${problemas.join('\n- ')}`);
}
