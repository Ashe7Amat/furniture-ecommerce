import { describe, it, expect } from 'vitest';
import {
  DURACION_MIN_DIAS,
  DURACION_MAX_DIAS,
  FIANZA_PORCENTAJE,
  TRAMOS_ALQUILER,
  tramoPara,
  calcularOrientacionAlquiler
} from './alquilerSimulador';

describe('alquilerSimulador', () => {
  it('mantiene los límites, tramos y porcentaje de fianza del servidor', () => {
    expect(DURACION_MIN_DIAS).toBe(1);
    expect(DURACION_MAX_DIAS).toBe(180);
    expect(FIANZA_PORCENTAJE).toBe(30);
    expect(TRAMOS_ALQUILER).toEqual([
      { desdeDias: 7, porcentaje: 0 },
      { desdeDias: 30, porcentaje: 0 }
    ]);
  });

  it('tramoPara selecciona el mayor tramo alcanzado o null si no alcanza ninguno', () => {
    expect(tramoPara(3)).toBeNull();
    expect(tramoPara(7)).toEqual({ desdeDias: 7, porcentaje: 0 });
    expect(tramoPara(29)).toEqual({ desdeDias: 7, porcentaje: 0 });
    expect(tramoPara(30)).toEqual({ desdeDias: 30, porcentaje: 0 });
    expect(tramoPara(10, null)).toEqual({ desdeDias: 7, porcentaje: 0 });
  });

  it('calcularOrientacionAlquiler calcula base, fianza del 30 % y normaliza entradas inválidas', () => {
    const res = calcularOrientacionAlquiler({ dias: 5, tarifaDiaria: 50, entrega: 'almacen' });
    expect(res).toEqual({
      dias: 5,
      tarifaDiaria: 50,
      entrega: 'almacen',
      tramoActivo: null,
      porcentajeDescuento: 0,
      base: 250,
      descuento: 0,
      alquilerNeto: 250,
      fianza: 75,
      fianzaPorcentaje: 30
    });

    const tramo7 = calcularOrientacionAlquiler({ dias: 10, tarifaDiaria: 40, entrega: 'entrega' });
    expect(tramo7.tramoActivo).toEqual({ desdeDias: 7, porcentaje: 0 });
    expect(tramo7.entrega).toBe('entrega');
    expect(tramo7.alquilerNeto).toBe(400);
    expect(tramo7.fianza).toBe(120);

    const clamp = calcularOrientacionAlquiler({ dias: 999, tarifaDiaria: -20 });
    expect(clamp.dias).toBe(180);
    expect(clamp.tarifaDiaria).toBe(0);
    expect(clamp.fianza).toBe(0);

    const invalido = calcularOrientacionAlquiler({ dias: 'abc', tarifaDiaria: 'xyz' });
    expect(invalido.dias).toBe(1);
    expect(invalido.tarifaDiaria).toBe(0);
  });

  it('aplica automáticamente descuentos no nulos cuando se configuran en los tramos', () => {
    const res = calcularOrientacionAlquiler({
      dias: 10,
      tarifaDiaria: 100,
      tramos: [
        { desdeDias: 7, porcentaje: 15 },
        { desdeDias: 30, porcentaje: 25 }
      ]
    });
    expect(res.base).toBe(1000);
    expect(res.porcentajeDescuento).toBe(15);
    expect(res.descuento).toBe(150);
    expect(res.alquilerNeto).toBe(850);
    expect(res.fianza).toBe(255);
  });
});
