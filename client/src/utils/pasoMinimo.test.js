import { describe, it, expect } from 'vitest';
import { calcularPasoMinimo } from './pasoMinimo';

describe('calcularPasoMinimo', () => {
  it('calcula Math.ceil(min + 5) cuando la dimensión mínima supera 45 cm', () => {
    expect(calcularPasoMinimo('180 x 70 x 85 cm')).toBe(75);
    expect(calcularPasoMinimo('140 x 60 x 90 cm')).toBe(65);
    expect(calcularPasoMinimo('Alto 85 x Ancho 120 x Fondo 52 cm')).toBe(57);
    expect(calcularPasoMinimo('80 x 50 cm')).toBe(55);
    expect(calcularPasoMinimo('90 cm')).toBe(95);
  });

  it('redondea hacia arriba cuando hay decimales', () => {
    expect(calcularPasoMinimo('120 x 75,2 x 85 cm')).toBe(81);
    expect(calcularPasoMinimo('100 x 45,1 x 80 cm')).toBe(51);
  });

  it('recurre a la descripción si medidas está vacío o no es parseable', () => {
    expect(calcularPasoMinimo('', 'Mesa de comedor 200 x 90 x 75 cm')).toBe(80);
    expect(calcularPasoMinimo('Medidas bajo consulta', 'Sofá 190 x 85 x 80 cm')).toBe(85);
    expect(calcularPasoMinimo({ medidas: '', descripcion: 'Butaca 75 x 70 x 80 cm' })).toBe(75);
  });

  it('devuelve null si cabe por cualquier puerta (dimensión mínima <= 45 cm)', () => {
    expect(calcularPasoMinimo('40 x 30 x 45 cm')).toBeNull();
    expect(calcularPasoMinimo('120 x 45 x 85 cm')).toBeNull();
    expect(calcularPasoMinimo('35 cm')).toBeNull();
    expect(calcularPasoMinimo('180 x 38 cm')).toBeNull();
  });

  it('devuelve null si las medidas no son parseables o están fuera de rango', () => {
    expect(calcularPasoMinimo(null, null)).toBeNull();
    expect(calcularPasoMinimo('')).toBeNull();
    expect(calcularPasoMinimo('Medidas bajo consulta')).toBeNull();
    expect(calcularPasoMinimo('0 x 60 x 80 cm')).toBeNull();
    expect(calcularPasoMinimo('1500 x 80 x 90 cm')).toBeNull();
  });
});
