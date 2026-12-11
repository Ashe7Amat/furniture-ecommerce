import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  CLAVE_VISTOS,
  MAX_VISTOS,
  obtenerVistosRecientemente,
  registrarVistoRecientemente,
  limpiarVistosRecientemente
} from './vistosRecientemente';
import { BRAND } from '../theme/brand.config';

describe('vistosRecientemente', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('usa la clave derivada de BRAND.idInterno y devuelve [] cuando no hay datos', () => {
    expect(CLAVE_VISTOS).toBe(`${BRAND.idInterno}-vistos`);
    expect(obtenerVistosRecientemente()).toEqual([]);
  });

  it('registra hasta 6 IDs sin duplicados y mueve el último visto al principio', () => {
    for (let i = 1; i <= 8; i++) {
      registrarVistoRecientemente(`p-${i}`);
    }
    expect(obtenerVistosRecientemente()).toEqual(['p-8', 'p-7', 'p-6', 'p-5', 'p-4', 'p-3']);
    expect(obtenerVistosRecientemente()).toHaveLength(MAX_VISTOS);

    registrarVistoRecientemente('p-4');
    expect(obtenerVistosRecientemente()).toEqual(['p-4', 'p-8', 'p-7', 'p-6', 'p-5', 'p-3']);
  });

  it('ignora IDs vacíos o inválidos al registrar y al leer JSON corrupto', () => {
    expect(registrarVistoRecientemente(null)).toEqual([]);
    expect(registrarVistoRecientemente('   ')).toEqual([]);

    localStorage.setItem(CLAVE_VISTOS, '{json-roto');
    expect(obtenerVistosRecientemente()).toEqual([]);

    localStorage.setItem(CLAVE_VISTOS, JSON.stringify({ no: 'array' }));
    expect(obtenerVistosRecientemente()).toEqual([]);

    localStorage.setItem(CLAVE_VISTOS, JSON.stringify([null, '', 'a', 42, 'a', {}]));
    expect(obtenerVistosRecientemente()).toEqual(['a', '42']);
  });

  it('limpiarVistosRecientemente borra la clave guardada', () => {
    registrarVistoRecientemente('m-1');
    expect(obtenerVistosRecientemente()).toEqual(['m-1']);
    limpiarVistosRecientemente();
    expect(obtenerVistosRecientemente()).toEqual([]);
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

    expect(obtenerVistosRecientemente()).toEqual([]);
    expect(registrarVistoRecientemente('m-1')).toEqual(['m-1']);
    expect(() => limpiarVistosRecientemente()).not.toThrow();
  });
});
