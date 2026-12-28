import { problemasDeEntornoProduccion, validarEntorno } from './validar-entorno';

const seguro = { JWT_SECRET: 'a'.repeat(40), CORS_ORIGINS: 'https://sipes.sublitex.pe' } as NodeJS.ProcessEnv;

describe('validarEntorno', () => {
  it('acepta una configuración segura', () => {
    expect(problemasDeEntornoProduccion(seguro)).toEqual([]);
  });

  it('rechaza el secreto de ejemplo y los secretos cortos', () => {
    expect(problemasDeEntornoProduccion({ ...seguro, JWT_SECRET: 'sublitex-dev-secret-change-in-production' })).toHaveLength(1);
    expect(problemasDeEntornoProduccion({ ...seguro, JWT_SECRET: 'corto' })).toHaveLength(1);
    expect(problemasDeEntornoProduccion({ ...seguro, JWT_SECRET: undefined })).toHaveLength(1);
  });

  it('rechaza CORS abierto, también desde la variable antigua', () => {
    expect(problemasDeEntornoProduccion({ ...seguro, CORS_ORIGINS: '*' })).toHaveLength(1);
    expect(problemasDeEntornoProduccion({ JWT_SECRET: seguro.JWT_SECRET, CORS_ORIGINS: '*' } as NodeJS.ProcessEnv)).toHaveLength(1);
    expect(problemasDeEntornoProduccion({ ...seguro, CORS_ORIGINS: 'https://a.pe, *' })).toHaveLength(1);
  });

  it('solo falla en producción', () => {
    expect(() => validarEntorno({ NODE_ENV: 'development', JWT_SECRET: 'x', CORS_ORIGINS: '*' } as NodeJS.ProcessEnv)).not.toThrow();
    expect(() => validarEntorno({ NODE_ENV: 'production', JWT_SECRET: 'x', CORS_ORIGINS: '*' } as NodeJS.ProcessEnv)).toThrow(/Configuración insegura/);
    expect(() => validarEntorno({ NODE_ENV: 'production', ...seguro } as NodeJS.ProcessEnv)).not.toThrow();
  });
});
