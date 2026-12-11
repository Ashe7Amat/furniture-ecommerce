import { describe, it, expect } from 'vitest';
import {
  esUuidSeleccion,
  normalizarIdsSeleccion,
  parsearSeleccionUrl,
  construirRutaSeleccion,
  construirUrlSeleccion
} from './seleccionUrl';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';

describe('seleccionUrl', () => {
  it('detecta UUIDs válidos', () => {
    expect(esUuidSeleccion(UUID_1)).toBe(true);
    expect(esUuidSeleccion(`  ${UUID_2}  `)).toBe(true);
    expect(esUuidSeleccion('no-es-uuid')).toBe(false);
    expect(esUuidSeleccion(null)).toBe(false);
  });

  it('construye rutas con lista de objetos o IDs, deduplicando y limpiando vacíos', () => {
    expect(construirRutaSeleccion([{ id: UUID_1 }, { id: UUID_1 }, { id: UUID_2 }, null])).toBe(
      `/catalogo?seleccion=${UUID_1},${UUID_2}`
    );
    expect(construirRutaSeleccion([UUID_1, '  ', '<script>'])).toBe(`/catalogo?seleccion=${UUID_1}`);
    expect(construirRutaSeleccion([])).toBe('/catalogo');
    expect(construirRutaSeleccion(null)).toBe('/catalogo');
  });

  it('construye URLs absolutas con origin explícito o window.location.origin', () => {
    expect(construirUrlSeleccion([UUID_1, UUID_2], 'https://ejemplo.com/')).toBe(
      `https://ejemplo.com/catalogo?seleccion=${UUID_1},${UUID_2}`
    );
    expect(construirUrlSeleccion([UUID_1])).toMatch(
      new RegExp(`/catalogo\\?seleccion=${UUID_1}$`)
    );
  });

  it('parsea URLSearchParams, query string y cadena separada por comas', () => {
    const params = new URLSearchParams(`seleccion=${UUID_1}, ,${UUID_2},${UUID_1}`);
    expect(parsearSeleccionUrl(params)).toEqual([UUID_1, UUID_2]);
    expect(parsearSeleccionUrl(`?categoria=Sillas&seleccion=${UUID_1},${UUID_2}`)).toEqual([
      UUID_1,
      UUID_2
    ]);
    expect(parsearSeleccionUrl(`seleccion=${UUID_1}`)).toEqual([UUID_1]);
    expect(parsearSeleccionUrl('seleccion=')).toEqual([]);
    expect(parsearSeleccionUrl(`${UUID_1}, ${UUID_2}`)).toEqual([UUID_1, UUID_2]);
    expect(parsearSeleccionUrl('')).toEqual([]);
    expect(parsearSeleccionUrl(new URLSearchParams())).toEqual([]);
    expect(parsearSeleccionUrl(123)).toEqual([]);
  });

  it('limita la selección a 50 piezas como máximo', () => {
    const muchos = Array.from({ length: 65 }, (_, i) => `id-${i}`);
    expect(normalizarIdsSeleccion(muchos)).toHaveLength(50);
  });
});
