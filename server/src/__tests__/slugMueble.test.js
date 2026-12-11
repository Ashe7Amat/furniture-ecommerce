const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  slugify,
  segmentoMueble,
  rutaMueble,
  extraerUuid,
  extraerIdDeSlug
} = require('../utils/slugMueble');

const UUID = '3f2a9c1e-7b41-4d2a-9e0f-1a2b3c4d5e6f';

describe('slugMueble (server)', () => {
  test('slugify normaliza acentos, eñes, símbolos y recorta a 80 caracteres sin guion final', () => {
    assert.equal(slugify('Sillón Español & Lámpara "Art Déco"'), 'sillon-espanol-lampara-art-deco');
    assert.equal(slugify('  ---Mesita   nórdica nº 2---  '), 'mesita-nordica-n-2');

    const largo = `${'a'.repeat(79)} bbbbb`;
    const recortado = slugify(largo);
    assert.ok(recortado.length <= 80);
    assert.equal(recortado, 'a'.repeat(79));
    assert.equal(slugify(null), '');
    assert.equal(slugify('---'), '');
  });

  test('segmentoMueble y rutaMueble aceptan objeto o (id, nombre) y codifican el id', () => {
    assert.equal(
      segmentoMueble({ id: UUID, nombre: 'Aparador de roble' }),
      `aparador-de-roble-${UUID}`
    );
    assert.equal(
      rutaMueble({ id: UUID, nombre: 'Aparador de roble' }),
      `/mueble/aparador-de-roble-${UUID}`
    );
    assert.equal(rutaMueble(UUID, 'Aparador de roble'), `/mueble/aparador-de-roble-${UUID}`);
    assert.equal(segmentoMueble({ id: 'a b/c' }), 'a%20b%2Fc');
    assert.equal(segmentoMueble(null), '');
    assert.equal(rutaMueble(''), '/mueble/');
  });

  test('extraerUuid extrae UUID plano o al final de un slug y devuelve "" si no hay UUID', () => {
    assert.equal(extraerUuid(UUID), UUID);
    assert.equal(extraerUuid(`silla-thonet-${UUID}`), UUID);
    assert.equal(extraerUuid(`  silla-${UUID.toUpperCase()}  `), UUID.toUpperCase());
    assert.equal(extraerUuid('m-trad'), '');
    assert.equal(extraerUuid(''), '');
    assert.equal(extraerUuid(null), '');
  });

  // CAVEAT Rule B (SPEC §2.1): IDs no-UUID con guiones propios (p. ej. `m-trad`) solo se preservan
  // sin prefijo de slug en `mueblesController.js` (`extraerUuid(id) || id`) y en `ogController.js`
  // (fallback a `req.params.id`). `extraerIdDeSlug` parte por el último `-` para slugs no-UUID.
  test('extraerIdDeSlug soporta UUIDs, slugs con UUID y IDs cortos no-UUID', () => {
    assert.equal(extraerIdDeSlug(UUID), UUID);
    assert.equal(extraerIdDeSlug(`silla-thonet-${UUID}`), UUID);
    assert.equal(extraerIdDeSlug('m1'), 'm1');
    assert.equal(extraerIdDeSlug('silla-tolix-m1'), 'm1');
    assert.equal(extraerIdDeSlug('abc-'), 'abc-');
    assert.equal(extraerIdDeSlug(''), '');
    assert.equal(extraerIdDeSlug('   '), '');
    assert.equal(extraerIdDeSlug(undefined), '');
  });
});
