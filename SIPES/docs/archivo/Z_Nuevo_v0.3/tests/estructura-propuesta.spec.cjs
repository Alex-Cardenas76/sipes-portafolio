const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const schema = fs.readFileSync(path.join(raiz, 'schema.prisma'), 'utf8');
const sql = fs.readFileSync(path.join(raiz, '01_constraints.sql'), 'utf8');
const er = fs.readFileSync(path.join(raiz, 'E_R.md'), 'utf8');

describe('integridad estructural de la propuesta', () => {
  test('las funciones privilegiadas no conceden EXECUTE a PUBLIC', () => {
    for (const nombre of [
      'sipes_cerrar_bloque',
      'sipes_intentar_cierre_comercial',
      'sipes_cancelar_pedido',
      'sipes_reabrir_bloque',
    ]) {
      expect(sql).toMatch(new RegExp(`REVOKE EXECUTE ON FUNCTION ${nombre}\\(`));
    }
  });

  test('Genero conserva las cinco opciones, incluidas NINO y NINA', () => {
    const valores = schema.match(/enum Genero \{([^}]+)\}/)?.[1].trim().split(/\s+/);
    expect(valores).toEqual(['HOMBRE', 'MUJER', 'NINO', 'NINA', 'SIN_ESPECIFICAR']);
    expect(er).toMatch(/`Genero` \| `HOMBRE`, `MUJER`, `NINO`, `NINA`, `SIN_ESPECIFICAR`/);
  });

  test('Cliente y Pedido comparten únicamente un contacto del mismo cliente', () => {
    expect(schema).toMatch(/model ClienteContacto \{/);
    expect(schema).toMatch(/contactoClienteId\s+String\?/);
    expect(schema).toMatch(/fields: \[contactoClienteId, clienteId\], references: \[id, clienteId\]/);
    expect(sql).toMatch(/"tipo" = 'CLUB' AND "tipoDocumento" = 'RUC'/);
    expect(sql).toMatch(/CREATE CONSTRAINT TRIGGER trg_cliente_contacto_principal/);
    expect(sql).toMatch(/Cada cliente debe tener exactamente un contacto principal/);
    expect(sql).toMatch(/cliente_contacto_documento_par/);
    expect(sql).toMatch(/cliente_contacto_representacion_coherente/);
    expect(schema).not.toMatch(/model DatosFacturacionPedido \{/);
    expect(schema).not.toMatch(/model AutorizacionEntrega \{/);
  });

  test('Producción separa los datos técnicos por diseño y tela', () => {
    expect(schema).toMatch(/model PreparacionProduccionDetalle \{/);
    expect(schema).toMatch(/preparacionProduccionDetalleId String/);
    expect(sql).toMatch(/La tela de la preparación y del nesting no coincide/);
  });

  test('la proforma nace en borrador y se emite totalmente itemizada', () => {
    expect(schema).toMatch(/enum EstadoProforma \{\s+BORRADOR/);
    expect(schema).toMatch(/estado\s+EstadoProforma @default\(BORRADOR\)/);
    expect(sql).toMatch(/El subtotal de la proforma debe coincidir con la suma de sus ítems/);
    expect(sql).toMatch(/Los ítems solo se modifican mientras la proforma está en BORRADOR/);
  });

  test('los colores y la imagen conservan historia inmutable', () => {
    expect(schema).toMatch(/codigoHexCongelado\s+String\?/);
    expect(schema).toMatch(/congeladaEn\s+DateTime\?/);
    expect(sql).toMatch(/La paleta de una versión congelada es inmutable/);
    expect(sql).toMatch(/La imagen no cambia después de proponer la versión/);
    expect(sql).toMatch(/Transición de versión visual no permitida/);
  });

  test('proforma y preparación exigen los cierres vigentes', () => {
    expect(sql).toMatch(/FUNCTION sipes_es_version_vigente_bloque/);
    expect(sql).toMatch(/La proforma debe usar los cierres vigentes de Diseño y Lista/);
    expect(sql).toMatch(/La preparación debe consumir los cierres vigentes de Diseño y Lista/);
  });

  test('el cierre es atómico y Comercial queda protegido', () => {
    expect(sql).toMatch(/FUNCTION sipes_cerrar_bloque/);
    expect(sql).toMatch(/INSERT INTO "VersionBloque"/);
    expect(sql).toMatch(/v_estado_pedido NOT IN \('EN_PRODUCCION', 'LISTO_PARA_ENTREGA'\)/);
    expect(sql).toMatch(/Comercial está cerrado; proformas, ítems, pagos y entrega son inmutables/);
  });

  test('el ER contiene todos los campos escalares de Prisma', () => {
    const modelos = [...schema.matchAll(/model\s+(\w+)\s*\{([\s\S]*?)\n\}/g)];
    const nombresModelos = new Set(modelos.map((modelo) => modelo[1]));
    const entidadesEr = new Map(
      [...er.matchAll(/^    (\w+) \{([\s\S]*?)^    \}/gm)]
        .map((entidad) => [
          entidad[1],
          new Set([...entidad[2].matchAll(/^        \S+\s+(\w+)/gm)].map((campo) => campo[1])),
        ]),
    );

    for (const modelo of modelos) {
      const camposEscalares = [...modelo[2].matchAll(/^\s{2}(\w+)\s+([^\s]+)/gm)]
        .filter((campo) => !nombresModelos.has(campo[2].replace(/[?\[\]]/g, '')))
        .map((campo) => campo[1]);
      expect(entidadesEr.has(modelo[1])).toBe(true);
      for (const campo of camposEscalares) {
        expect(entidadesEr.get(modelo[1]).has(campo)).toBe(true);
      }
    }
  });
});
