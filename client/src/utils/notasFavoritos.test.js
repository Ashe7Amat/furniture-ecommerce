import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  CLAVE_NOTAS_FAVORITOS,
  MAX_LONGITUD_NOTA,
  obtenerNotasFavoritos,
  guardarNotaFavorito,
  limpiarNotasFavoritos
} from './notasFavoritos';
import { BRAND } from '../theme/brand.config';

describe('notasFavoritos', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('usa la clave derivada de BRAND.idInterno y devuelve {} cuando no hay datos', () => {
    expect(CLAVE_NOTAS_FAVORITOS).toBe(`${BRAND.idInterno}-fav-notas`);
    expect(MAX_LONGITUD_NOTA).toBe(140);
    expect(obtenerNotasFavoritos()).toEqual({});
  });

  it('guarda, actualiza y recorta notas a 140 caracteres por ID de pieza', () => {
    const notaLarga = 'A'.repeat(160);
    const trasGuardar = guardarNotaFavorito('m-1', notaLarga);

    expect(trasGuardar['m-1']).toHaveLength(140);
    expect(obtenerNotasFavoritos()).toEqual({ 'm-1': 'A'.repeat(140) });

    guardarNotaFavorito('m-2', 'Salón escena 2');
    expect(obtenerNotasFavoritos()).toEqual({
      'm-1': 'A'.repeat(140),
      'm-2': 'Salón escena 2'
    });
  });

  it('elimina la entrada cuando la nota queda vacía o en blanco y limpia la clave si no quedan notas', () => {
    guardarNotaFavorito('m-1', 'Recibidor');
    guardarNotaFavorito('m-2', 'Cocina');

    expect(guardarNotaFavorito('m-1', '   ')).toEqual({ 'm-2': 'Cocina' });
    expect(guardarNotaFavorito('m-2', '')).toEqual({});
    expect(localStorage.getItem(CLAVE_NOTAS_FAVORITOS)).toBeNull();
  });

  it('ignora IDs inválidos, entradas corruptas y tipos no válidos', () => {
    expect(guardarNotaFavorito(null, 'Algo')).toEqual({});
    expect(guardarNotaFavorito('   ', 'Algo')).toEqual({});
    expect(guardarNotaFavorito('m-1', 123)).toEqual({});

    localStorage.setItem(CLAVE_NOTAS_FAVORITOS, '{json-roto');
    expect(obtenerNotasFavoritos()).toEqual({});

    localStorage.setItem(CLAVE_NOTAS_FAVORITOS, JSON.stringify(['array', 'invalido']));
    expect(obtenerNotasFavoritos()).toEqual({});

    localStorage.setItem(
      CLAVE_NOTAS_FAVORITOS,
      JSON.stringify({ '': 'vacia', m1: 99, m2: '   ', m3: 'Escena 4' })
    );
    expect(obtenerNotasFavoritos()).toEqual({ m3: 'Escena 4' });
  });

  it('limpiarNotasFavoritos borra la clave guardada', () => {
    guardarNotaFavorito('m-1', 'Salón');
    expect(obtenerNotasFavoritos()).toEqual({ 'm-1': 'Salón' });
    limpiarNotasFavoritos();
    expect(obtenerNotasFavoritos()).toEqual({});
  });

  it('es seguro si localStorage lanza errores (modo privado)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(obtenerNotasFavoritos()).toEqual({});
    expect(guardarNotaFavorito('m-1', 'Salón')).toEqual({ 'm-1': 'Salón' });
    expect(() => limpiarNotasFavoritos()).not.toThrow();
  });
});
