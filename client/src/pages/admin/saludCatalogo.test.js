import { describe, it, expect } from 'vitest';
import {
  stockDe,
  leerStock,
  tieneStockAgotado,
  sinMedidas,
  sinSegundaFoto,
  sinTraducciones,
  FILTROS_RAPIDOS_INVENTARIO
} from './saludCatalogo';

describe('saludCatalogo', () => {
  it('stockDe devuelve 1 por defecto y conserva 0 o números válidos', () => {
    expect(stockDe(undefined)).toBe(1);
    expect(stockDe(null)).toBe(1);
    expect(stockDe('')).toBe(1);
    expect(stockDe(0)).toBe(0);
    expect(stockDe('4')).toBe(4);
  });

  it('leerStock valida enteros entre 0 y 9999', () => {
    expect(leerStock('0')).toEqual({ valor: 0 });
    expect(leerStock('15')).toEqual({ valor: 15 });
    expect(leerStock('')).toHaveProperty('error');
    expect(leerStock('-1')).toHaveProperty('error');
    expect(leerStock('10000')).toHaveProperty('error');
  });

  it('tieneStockAgotado detecta stock <= 0 o estado vendido cuando falta stock', () => {
    expect(tieneStockAgotado({ stock: 0, estado: 'disponible' })).toBe(true);
    expect(tieneStockAgotado({ stock: 2, estado: 'vendido' })).toBe(false);
    expect(tieneStockAgotado({ stock: null, estado: 'vendido' })).toBe(true);
    expect(tieneStockAgotado({ stock: '', estado: 'disponible' })).toBe(false);
  });

  it('sinMedidas y sinSegundaFoto detectan campos faltantes', () => {
    expect(sinMedidas({ medidas: '' })).toBe(true);
    expect(sinMedidas({ medidas: '  ' })).toBe(true);
    expect(sinMedidas({ medidas: '80 x 40 cm' })).toBe(false);

    expect(sinSegundaFoto({ imagenes: [] })).toBe(true);
    expect(sinSegundaFoto({ imagenes: ['1.jpg'] })).toBe(true);
    expect(sinSegundaFoto({ imagenes: ['1.jpg', '2.jpg'] })).toBe(false);
  });

  it('sinTraducciones devuelve true si falta el nombre en alguno de ca, en o fr', () => {
    expect(sinTraducciones(null)).toBe(true);
    expect(sinTraducciones({})).toBe(true);
    expect(
      sinTraducciones({
        traducciones: {
          ca: { nombre: 'Cadira' },
          en: { nombre: 'Chair' }
        }
      })
    ).toBe(true);
    expect(
      sinTraducciones({
        traducciones: {
          ca: { nombre: 'Cadira' },
          en: { nombre: 'Chair' },
          fr: { nombre: '   ' }
        }
      })
    ).toBe(true);
    expect(
      sinTraducciones({
        traducciones: {
          ca: { nombre: 'Cadira' },
          en: { nombre: 'Chair' },
          fr: { nombre: 'Chaise' }
        }
      })
    ).toBe(false);
  });

  it('FILTROS_RAPIDOS_INVENTARIO incluye agotado, sin_medidas, sin_segunda_foto y sin_traducciones', () => {
    expect(FILTROS_RAPIDOS_INVENTARIO.map((f) => [f.id, f.etiqueta])).toEqual([
      ['agotado', 'Stock agotado'],
      ['sin_medidas', 'Sin medidas'],
      ['sin_segunda_foto', 'Sin 2ª foto'],
      ['sin_traducciones', 'Sin traducciones']
    ]);

    const filtroTrad = FILTROS_RAPIDOS_INVENTARIO.find((f) => f.id === 'sin_traducciones');
    expect(filtroTrad.coincide({ traducciones: { ca: { nombre: 'A' }, en: { nombre: 'B' } } })).toBe(true);
    expect(
      filtroTrad.coincide({
        traducciones: { ca: { nombre: 'A' }, en: { nombre: 'B' }, fr: { nombre: 'C' } }
      })
    ).toBe(false);
  });
});
