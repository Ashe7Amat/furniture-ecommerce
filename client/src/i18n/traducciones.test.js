import { describe, it, expect } from 'vitest';
import { IDIOMAS, IDIOMA_DEFECTO, CLAVE_IDIOMA, TRADUCCIONES, esIdiomaValido, traducir } from './traducciones';
import { BRAND } from '../theme/brand.config';

describe('traducciones i18n (ES / EN / CA)', () => {
  it('soporta es, en y ca con español por defecto y clave de marca', () => {
    expect(IDIOMAS).toEqual(['es', 'en', 'ca']);
    expect(IDIOMA_DEFECTO).toBe('es');
    expect(CLAVE_IDIOMA).toBe(`${BRAND.idInterno}-lang`);
    expect(esIdiomaValido('es')).toBe(true);
    expect(esIdiomaValido('en')).toBe(true);
    expect(esIdiomaValido('ca')).toBe(true);
    expect(esIdiomaValido('fr')).toBe(false);
  });

  it('es, en y ca tienen exactamente las mismas claves y ningún texto vacío', () => {
    const clavesEs = Object.keys(TRADUCCIONES.es).sort();
    for (const idioma of IDIOMAS) {
      const claves = Object.keys(TRADUCCIONES[idioma]).sort();
      expect(claves).toEqual(clavesEs);
      for (const clave of claves) {
        expect(typeof TRADUCCIONES[idioma][clave]).toBe('string');
        expect(TRADUCCIONES[idioma][clave].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('interpola BRAND dinámicamente y soporta variables y fallbacks seguros', () => {
    expect(traducir('es', 'home.pasosTitulo')).toBe(`Cómo funciona ${BRAND.nombreCorto}`);
    expect(traducir('en', 'home.pasosTitulo')).toBe(`How ${BRAND.nombreCorto} works`);
    expect(traducir('ca', 'home.pasosTitulo')).toBe(`Com funciona ${BRAND.nombreCorto}`);

    expect(traducir('en', 'cart.titulo', { count: 3 })).toBe('Your Bag (3)');
    expect(traducir('en', 'cart.titulo', { otro: 1 })).toBe('Your Bag ({count})');
    expect(traducir('fr', 'cart.subtotal')).toBe('Subtotal');
    expect(traducir('es', 'clave.inexistente')).toBe('clave.inexistente');
  });

  it('no introduce la expresión prohibida en ningún idioma', () => {
    for (const idioma of IDIOMAS) {
      for (const texto of Object.values(TRADUCCIONES[idioma])) {
        expect(texto.toLowerCase()).not.toContain('pieza única');
      }
    }
  });
});
