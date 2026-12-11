import { describe, it, expect } from 'vitest';
import { parsearDimensiones } from './parsearDimensiones';

describe('parsearDimensiones', () => {
  it('extrae ancho, fondo y alto de medidas compuestas de 3 ejes', () => {
    expect(parsearDimensiones('120 x 45 x 85 cm')).toEqual({
      alto: 85,
      ancho: 120,
      fondo: 45
    });
    expect(parsearDimensiones('140×50×90 cm')).toEqual({
      alto: 90,
      ancho: 140,
      fondo: 50
    });
    expect(parsearDimensiones('120,5 * 45,2 * 85 cm')).toEqual({
      alto: 85,
      ancho: 120.5,
      fondo: 45.2
    });
  });

  it('extrae ancho y alto de medidas de 2 ejes y alto de 1 eje', () => {
    expect(parsearDimensiones('80 x 50 cm')).toEqual({
      alto: 50,
      ancho: 80,
      fondo: null
    });
    expect(parsearDimensiones('Espejo dorado de 90 cm de diámetro.')).toEqual({
      alto: 90,
      ancho: null,
      fondo: null
    });
  });

  it('respeta etiquetas explícitas de alto, ancho y fondo', () => {
    expect(parsearDimensiones('Alto 85 x Ancho 120 x Fondo 45 cm')).toEqual({
      alto: 85,
      ancho: 120,
      fondo: 45
    });
    expect(parsearDimensiones('Altura: 190 cm, Profundidad: 40 cm')).toEqual({
      alto: 190,
      ancho: null,
      fondo: 40
    });
  });

  it('recurre a descripcion cuando medidas está vacío o no es parseable', () => {
    expect(parsearDimensiones('', 'Aparador roble 140 x 50 x 90 cm')).toEqual({
      alto: 90,
      ancho: 140,
      fondo: 50
    });
    expect(parsearDimensiones('Medidas bajo consulta', 'Mesa 180 x 90 x 75 cm')).toEqual({
      alto: 75,
      ancho: 180,
      fondo: 90
    });
    expect(parsearDimensiones({ medidas: '', descripcion: '90 cm' })).toEqual({
      alto: 90,
      ancho: null,
      fondo: null
    });
  });

  it('devuelve null cuando no es parseable o los valores están fuera de rango', () => {
    expect(parsearDimensiones(null, null)).toBeNull();
    expect(parsearDimensiones('')).toBeNull();
    expect(parsearDimensiones('Medidas bajo consulta')).toBeNull();
    expect(parsearDimensiones('0 x 45 x 85 cm')).toBeNull();
    expect(parsearDimensiones('1500 x 45 x 85 cm')).toBeNull();
    expect(parsearDimensiones('0 x 50 cm')).toBeNull();
    expect(parsearDimensiones('0 cm')).toBeNull();
    expect(parsearDimensiones('Alto 0 cm')).toBeNull();
  });
});
