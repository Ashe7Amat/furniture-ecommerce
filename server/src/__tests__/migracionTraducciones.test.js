// Validación estática de la migración idempotente de traducciones del catálogo (CA / EN / FR).
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { schemaMuebleEditar } = require('../schemas/muebles');

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'migrations');
const UP_PATH = path.join(MIGRATIONS_DIR, '20261211180000_backfill_muebles_traducciones.sql');
const DOWN_PATH = path.join(
  MIGRATIONS_DIR,
  '20261211180000_backfill_muebles_traducciones.down.sql'
);

const sqlUp = fs.readFileSync(UP_PATH, 'utf8');
const sqlDown = fs.readFileSync(DOWN_PATH, 'utf8');
const sinComentarios = sqlUp.replace(/--.*$/gm, '');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORBIDDEN_COPY = /pieza\s+única|peça\s+única|unique\s+piece|pièce\s+unique/i;
const IDIOMAS = ['ca', 'en', 'fr'];
const LIMITES = { nombre: 200, descripcion: 5000, material: 200, epoca: 120 };

function extraerFilasValues(sql) {
  const bloque = sql.match(/VALUES\s*([\s\S]*?)\)\s*AS\s+v\s*\(\s*id\s*,\s*traduccion\s*\)/i);
  assert.ok(bloque, 'Debe existir bloque VALUES (...) AS v(id, traduccion)');
  const lineasNoVacias = bloque[1]
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const filas = [];
  const rowRegex = /\(\s*'([^']+)'::uuid\s*,\s*'((?:[^']|'')*)'::jsonb\s*\)/g;
  let match;
  while ((match = rowRegex.exec(bloque[1])) !== null) {
    filas.push({
      id: match[1],
      jsonRaw: match[2].replace(/''/g, "'")
    });
  }
  assert.equal(
    lineasNoVacias.length,
    filas.length,
    'Cada línea de VALUES debe tener formato exacto (...::uuid, ...::jsonb)'
  );
  return filas;
}

describe('20261211180000_backfill_muebles_traducciones.sql', () => {
  test('usa UPDATE public.muebles idempotente con merge JSONB seguro y sin BEGIN/COMMIT', () => {
    assert.doesNotMatch(sinComentarios, /^\s*BEGIN\s*;/im);
    assert.doesNotMatch(sinComentarios, /^\s*COMMIT\s*;/im);
    assert.match(sinComentarios, /UPDATE\s+public\.muebles\s+AS\s+m/i);
    assert.match(
      sinComentarios,
      /SET\s+traducciones\s*=\s*COALESCE\(m\.traducciones,\s*'\{\}'::jsonb\)\s*\|\|\s*jsonb_build_object\(/i
    );
    for (const lang of IDIOMAS) {
      assert.match(
        sinComentarios,
        new RegExp(
          `'${lang}'\\s*,\\s*COALESCE\\(v\\.traduccion->'${lang}',\\s*'\\{\\}'::jsonb\\)\\s*\\|\\|\\s*COALESCE\\(m\\.traducciones->'${lang}',\\s*'\\{\\}'::jsonb\\)`,
          'i'
        ),
        `Falta merge seguro para idioma ${lang}`
      );
    }
    assert.match(
      sinComentarios,
      /WHERE\s+m\.id\s*=\s*v\.id\s+AND\s+m\.traducciones\s+IS\s+DISTINCT\s+FROM\s*\(/i
    );
  });

  test('contiene exactamente 83 filas con UUIDs únicos, ::uuid/::jsonb y JSON válido', () => {
    const filas = extraerFilasValues(sinComentarios);
    assert.equal(filas.length, 83, `Se esperaban 83 filas y se encontraron ${filas.length}`);

    const idsVistos = new Set();
    for (const fila of filas) {
      assert.match(fila.id, UUID_REGEX, `UUID inválido: ${fila.id}`);
      assert.ok(!idsVistos.has(fila.id), `UUID duplicado: ${fila.id}`);
      idsVistos.add(fila.id);

      let obj;
      assert.doesNotThrow(() => {
        obj = JSON.parse(fila.jsonRaw);
      }, `JSON inválido para ${fila.id}`);

      assert.deepEqual(Object.keys(obj).sort(), ['ca', 'en', 'fr'], `Idiomas en ${fila.id}`);
      for (const lang of IDIOMAS) {
        const bloque = obj[lang];
        assert.equal(typeof bloque.nombre, 'string');
        assert.equal(typeof bloque.descripcion, 'string');
        assert.ok(bloque.nombre.trim().length > 0, `nombre vacío en ${fila.id} (${lang})`);
        assert.ok(
          bloque.descripcion.trim().length > 0,
          `descripcion vacía en ${fila.id} (${lang})`
        );
        assert.ok(
          bloque.nombre.length <= LIMITES.nombre,
          `nombre supera ${LIMITES.nombre} en ${fila.id} (${lang})`
        );
        assert.ok(
          bloque.descripcion.length <= LIMITES.descripcion,
          `descripcion supera ${LIMITES.descripcion} en ${fila.id} (${lang})`
        );
      }

      const validacion = schemaMuebleEditar.safeParse({ traducciones: obj });
      assert.equal(
        validacion.success,
        true,
        `schemaMuebleEditar rechazó ${fila.id}: ${JSON.stringify(validacion.error?.issues)}`
      );
    }
  });

  test('preserva inscripciones de marca y no contiene copy prohibido de pieza única', () => {
    assert.doesNotMatch(sqlUp, FORBIDDEN_COPY);
    const filas = extraerFilasValues(sinComentarios);
    const maleta = filas.find((f) => f.id === '7cb384a2-a7bd-40bf-92ec-83f8868ab5ed');
    assert.ok(maleta, 'Debe incluir la maleta NAV-BAU-019');
    const parsed = JSON.parse(maleta.jsonRaw);
    for (const lang of IDIOMAS) {
      assert.ok(parsed[lang].descripcion.includes('Star Factory'));
      assert.ok(parsed[lang].descripcion.includes('Steel No. 1'));
    }
  });

  test('la migración .down.sql incluye advertencia y revierte los 83 UUIDs sin BEGIN/COMMIT', () => {
    assert.match(sqlDown, /ADVERTENCIA/);
    assert.doesNotMatch(sqlDown.replace(/--.*$/gm, ''), /^\s*BEGIN\s*;/im);
    assert.doesNotMatch(sqlDown.replace(/--.*$/gm, ''), /^\s*COMMIT\s*;/im);
    const downUuids = [...sqlDown.matchAll(/'([0-9a-f-]{36})'::uuid/gi)].map((m) => m[1]);
    assert.equal(downUuids.length, 83);
  });
});
