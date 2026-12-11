import { describe, it, expect } from 'vitest';
import {
  slugify,
  segmentoMueble,
  rutaMueble,
  extraerUuid,
  extraerIdDeSlug
} from './slugMueble';

const UUID = '3f2a9c1e-7b41-4d2a-9e0f-1a2b3c4d5e6f';

describe('slugify', () => {
  it('normaliza tildes, diéresis, eñes, signos y espacios en minúsculas', () => {
    expect(slugify('Sillón Español & Lámpara "Art Déco"')).toBe('sillon-espanol-lampara-art-deco');
    expect(slugify('  ---Mesita   nórdica nº 2---  ')).toBe('mesita-nordica-n-2');
    expect(slugify('Sofà çedre')).toBe('sofa-cedre');
  });

  it('recorta a máximo 80 caracteres y elimina el guion final si queda cortado', () => {
    const largo = 'a'.repeat(79) + ' bbbbb';
    const resultado = slugify(largo);
    expect(resultado.length).toBeLessThanOrEqual(80);
    expect(resultado).toBe('a'.repeat(79));
    expect(resultado.endsWith('-')).toBe(false);
  });

  it('devuelve cadena vacía con valores nulos, vacíos o sin caracteres alfanuméricos', () => {
    expect(slugify('')).toBe('');
    expect(slugify(null)).toBe('');
    expect(slugify(undefined)).toBe('');
    expect(slugify('---***---')).toBe('');
  });
});

describe('segmentoMueble y rutaMueble', () => {
  it('genera <slug>-<id> aceptando objeto o pareja (id, nombre)', () => {
    expect(segmentoMueble({ id: UUID, nombre: 'Aparador de roble' })).toBe(
      `aparador-de-roble-${UUID}`
    );
    expect(rutaMueble({ id: UUID, nombre: 'Aparador de roble' })).toBe(
      `/mueble/aparador-de-roble-${UUID}`
    );
    expect(rutaMueble(UUID, 'Aparador de roble')).toBe(`/mueble/aparador-de-roble-${UUID}`);
  });

  it('sin nombre o con nombre vacío devuelve solo el id codificado', () => {
    expect(segmentoMueble({ id: UUID })).toBe(UUID);
    expect(segmentoMueble({ id: 'a b' })).toBe('a%20b');
    expect(segmentoMueble({ id: 'a b/c', nombre: '' })).toBe('a%20b%2Fc');
    expect(rutaMueble('a b')).toBe('/mueble/a%20b');
  });

  it('sin id devuelve cadena vacía y /mueble/', () => {
    expect(segmentoMueble(null)).toBe('');
    expect(segmentoMueble({ nombre: 'Silla' })).toBe('');
    expect(rutaMueble(undefined)).toBe('/mueble/');
  });
});

describe('extraerUuid y extraerIdDeSlug', () => {
  it('prioriza UUID al final (Rule A): acepta UUID plano y <slug>-<uuid>', () => {
    expect(extraerUuid(UUID)).toBe(UUID);
    expect(extraerUuid(`silla-thonet-${UUID}`)).toBe(UUID);
    expect(extraerUuid('no-es-uuid')).toBe('');

    expect(extraerIdDeSlug(UUID)).toBe(UUID);
    expect(extraerIdDeSlug(`silla-thonet-${UUID}`)).toBe(UUID);
    expect(extraerIdDeSlug(`  silla-con-muchos-guiones-${UUID.toUpperCase()}  `)).toBe(
      UUID.toUpperCase()
    );
  });

  it('soporta IDs cortos no-UUID en tests/E2E (Rule B): plano y con prefijo slug', () => {
    expect(extraerIdDeSlug('m1')).toBe('m1');
    expect(extraerIdDeSlug('silla-tolix-m1')).toBe('m1');
    expect(extraerIdDeSlug('x')).toBe('x');
    expect(extraerIdDeSlug('abc-')).toBe('abc-');
  });

  /**
   * CAVEAT Rule B (SPEC §2.1):
   * Los IDs no-UUID que contienen guiones propios (p. ej. `m-trad` en servidor o `s-0` en
   * `Header.test.jsx`) solo se preservan sin prefijo de slug en `server/src/controllers/mueblesController.js`
   * (`extraerUuid(id) || id`) y en `ogController.js` (fallback a `req.params.id`). En el cliente,
   * las fixtures no-UUID de tests no deben pasar IDs con guion directamente a `/mueble/:id` sin slug.
   */
  it('devuelve cadena vacía con entradas no válidas o vacías', () => {
    expect(extraerIdDeSlug('')).toBe('');
    expect(extraerIdDeSlug('   ')).toBe('');
    expect(extraerIdDeSlug(null)).toBe('');
    expect(extraerIdDeSlug(123)).toBe('');
    expect(extraerUuid(null)).toBe('');
    expect(extraerUuid('   ')).toBe('');
  });
});
