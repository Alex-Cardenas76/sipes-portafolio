const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const schema = fs.readFileSync(path.join(raiz, 'schema.prisma'), 'utf8');
const constraints = fs.readFileSync(path.join(raiz, '01_constraints.sql'), 'utf8');
const ddl = fs.readFileSync(
  path.join(raiz, 'migrations', '20261020000000_init_z_nuevo', 'migration.sql'),
  'utf8',
);
const constraintsMigration = fs.readFileSync(
  path.join(raiz, 'migrations', '20261020000001_constraints_z_nuevo', 'migration.sql'),
  'utf8',
);

describe('migración inicial para un proyecto limpio', () => {
  test('el DDL crea cada modelo del esquema objetivo una sola vez', () => {
    const modelos = [...schema.matchAll(/^model (\w+) \{/gm)].map((m) => m[1]).sort();
    const tablas = [...ddl.matchAll(/^CREATE TABLE "(\w+)" \(/gm)].map((m) => m[1]).sort();

    expect(modelos).toHaveLength(40);
    expect(tablas).toEqual(modelos);
    expect(ddl).toMatch(/CREATE TYPE "Genero" AS ENUM \('HOMBRE', 'MUJER', 'NINO', 'NINA', 'SIN_ESPECIFICAR'\)/);
    expect(ddl).toMatch(/\bBEGIN;[\s\S]*\bCOMMIT;\s*$/);
  });

  test('la fuente vigente es la migración histórica más los ajustes posteriores', () => {
    const migracion = (nombre) =>
      fs.readFileSync(path.join(raiz, 'migrations', nombre, 'migration.sql'), 'utf8').replace(/\r\n/g, '\n');
    const bloqueFuncion = (texto, firma) => {
      const inicio = texto.indexOf(`CREATE OR REPLACE FUNCTION ${firma}`);
      expect(inicio).toBeGreaterThanOrEqual(0);
      const fin = texto.indexOf('\n$$;', inicio) + 4;
      return { inicio, fin, texto: texto.slice(inicio, fin) };
    };
    const reemplazarFuncion = (texto, firma, nuevoBloque) => {
      const { inicio, fin } = bloqueFuncion(texto, firma);
      return texto.slice(0, inicio) + nuevoBloque + texto.slice(fin);
    };

    const historico = constraintsMigration.replace(/\r\n/g, '\n');
    const vigente = constraints.replace(/\r\n/g, '\n');
    const anulacion = migracion('20261022000001_pago_anulacion');
    const pgcrypto = migracion('20261022000000_fix_pgcrypto_search_path');
    const ajusteContacto = migracion('20261020000003_fix_search_path_prepare_app_role');

    expect(ajusteContacto).toContain('ALTER FUNCTION public.sipes_exigir_contacto_principal_cliente()');
    expect(pgcrypto).toContain('ALTER FUNCTION sipes_cerrar_bloque(');
    expect(pgcrypto).toContain('ALTER FUNCTION sipes_intentar_cierre_comercial(TEXT)');

    const funcionAnterior = 'CREATE OR REPLACE FUNCTION sipes_exigir_contacto_principal_cliente()\nRETURNS TRIGGER LANGUAGE plpgsql AS $$';
    const funcionActual = 'CREATE OR REPLACE FUNCTION sipes_exigir_contacto_principal_cliente()\nRETURNS TRIGGER LANGUAGE plpgsql\nSET search_path = public, pg_temp\nAS $$';
    expect(historico).toContain(funcionAnterior);
    let esperado = historico.replace(funcionAnterior, () => funcionActual);

    const conExtensions = (bloque) => bloque.replace('SET search_path = public, pg_temp', 'SET search_path = public, extensions, pg_temp');
    const cerrarBloque = 'sipes_cerrar_bloque(';
    esperado = reemplazarFuncion(esperado, cerrarBloque, conExtensions(bloqueFuncion(esperado, cerrarBloque).texto));

    esperado = reemplazarFuncion(esperado, 'sipes_validar_pago()', bloqueFuncion(anulacion, 'sipes_validar_pago()').texto);
    const cierreComercial = 'sipes_intentar_cierre_comercial(p_pedido_id TEXT)';
    esperado = reemplazarFuncion(esperado, cierreComercial, bloqueFuncion(anulacion, cierreComercial).texto);

    // Migración 20261026000001: el correo deja de ser obligatorio en el envío y el snapshot de Comercial incluye `direccion`.
    const correoOpcional = migracion('20261026000001_correo_opcional_snapshot_direccion');
    esperado = reemplazarFuncion(esperado, cierreComercial, bloqueFuncion(correoOpcional, cierreComercial).texto);
    const inicioCheckEntrega = 'ALTER TABLE "DatosEntrega"\n  ADD CONSTRAINT datos_entrega_modalidad_coherente CHECK (';
    const bloqueCheckEntrega = (texto) => {
      const inicio = texto.indexOf(inicioCheckEntrega);
      expect(inicio).toBeGreaterThanOrEqual(0);
      return { inicio, fin: texto.indexOf('\n  );\n', inicio) + '\n  );\n'.length };
    };
    const checkAnterior = bloqueCheckEntrega(esperado);
    const checkNuevo = bloqueCheckEntrega(correoOpcional);
    esperado =
      esperado.slice(0, checkAnterior.inicio) +
      correoOpcional.slice(checkNuevo.inicio, checkNuevo.fin) +
      esperado.slice(checkAnterior.fin);

    // Objetos que nacieron en migraciones posteriores: deben figurar textualmente en la sección marcada de la fuente vigente.
    const seccionPosterior = vigente.match(
      /-- INICIO objetos añadidos por migraciones posteriores[\s\S]*?-- FIN objetos añadidos por migraciones posteriores\n/,
    );
    expect(seccionPosterior).not.toBeNull();
    const bloquesPosteriores = [
      [migracion('20261021000000_bk1_escritura_identidad_clientes_catalogos_pedidos'), 'sipes_crear_bloques_pedido()'],
      [migracion('20261021000000_bk1_escritura_identidad_clientes_catalogos_pedidos'), 'sipes_avanzar_estado_pedido('],
      [migracion('20261026000000_campos_ficha_pedido_entrega_prenda'), 'sipes_validar_disenadores_pedido()'],
    ];
    for (const [texto, firmaPosterior] of bloquesPosteriores) {
      expect(seccionPosterior[0]).toContain(bloqueFuncion(texto, firmaPosterior).texto);
    }
    const revocacion = migracion('20261028000000_revocar_execute_public_validar_disenadores');
    expect(revocacion).toContain('REVOKE EXECUTE ON FUNCTION sipes_validar_disenadores_pedido() FROM PUBLIC;');
    expect(seccionPosterior[0]).toContain('REVOKE EXECUTE ON FUNCTION sipes_validar_disenadores_pedido() FROM PUBLIC;');
    for (const nombre of ['trg_crear_bloques_pedido', 'trg_validar_disenadores_pedido', 'pedido_codigo_legado_no_vacio', 'pedido_disenadores_coherentes']) {
      expect(seccionPosterior[0]).toContain(nombre);
    }

    const montoAnterior = 'ALTER TABLE "Pago"\n  ADD CONSTRAINT pago_monto_positivo CHECK (monto > 0);';
    expect(esperado).toContain(montoAnterior);
    expect(anulacion).toContain('ADD CONSTRAINT pago_monto_coherente CHECK (');
    expect(vigente).toContain('ADD CONSTRAINT pago_monto_coherente CHECK (');
    expect(vigente).not.toContain('pago_monto_positivo');

    const sinComentariosDeEstado = (texto) =>
      texto
        .replace(/ALTER TABLE "Pago"\n  ADD CONSTRAINT pago_monto_(positivo|coherente) CHECK \([\s\S]*?\);\n/, '')
        .replace(/-- R-I14 y R-I26:.*\n-- .*\n/, '')
        .replace(/-- INICIO objetos añadidos por migraciones posteriores[\s\S]*?-- FIN objetos añadidos por migraciones posteriores\n\n/, '')
        .replace(/-- El rol sipes_app se crea[\s\S]*?\n\n(?=-- El rol real)/, '');
    expect(sinComentariosDeEstado(vigente)).toBe(sinComentariosDeEstado(esperado));
  });
});
