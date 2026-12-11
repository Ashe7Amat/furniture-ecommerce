import { describe, it, expect } from 'vitest';
import {
  IDIOMAS,
  IDIOMA_DEFECTO,
  IDIOMA_NOMBRES,
  CLAVE_IDIOMA,
  TRADUCCIONES,
  esIdiomaValido,
  traducir,
  traducirCategoria,
  traducirCampoMueble,
} from './traducciones';
import { BRAND } from '../theme/brand.config';

describe('traducciones i18n (ES / CA / EN / FR)', () => {
  it('soporta es, ca, en y fr con español por defecto y clave de marca', () => {
    expect(IDIOMAS).toEqual(['es', 'ca', 'en', 'fr']);
    expect(IDIOMA_DEFECTO).toBe('es');
    expect(CLAVE_IDIOMA).toBe(`${BRAND.idInterno}-lang`);
    expect(IDIOMA_NOMBRES).toEqual({
      es: 'Español',
      ca: 'Català',
      en: 'English',
      fr: 'Français',
    });
    expect(esIdiomaValido('es')).toBe(true);
    expect(esIdiomaValido('ca')).toBe(true);
    expect(esIdiomaValido('en')).toBe(true);
    expect(esIdiomaValido('fr')).toBe(true);
    expect(esIdiomaValido('de')).toBe(false);
  });

  it('es, ca, en y fr tienen exactamente las mismas claves y ningún texto vacío', () => {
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
    expect(traducir('ca', 'home.pasosTitulo')).toBe(`Com funciona ${BRAND.nombreCorto}`);
    expect(traducir('en', 'home.pasosTitulo')).toBe(`How ${BRAND.nombreCorto} works`);
    expect(traducir('fr', 'home.pasosTitulo')).toBe(`Comment fonctionne ${BRAND.nombreCorto}`);

    expect(traducir('en', 'cart.titulo', { count: 3 })).toBe('Your Bag (3)');
    expect(traducir('fr', 'cart.titulo', { count: 3 })).toBe('Votre Panier (3)');
    expect(traducir('en', 'cart.titulo', { otro: 1 })).toBe('Your Bag ({count})');
    expect(traducir('de', 'cart.subtotal')).toBe('Subtotal');
    expect(traducir('es', 'clave.inexistente')).toBe('clave.inexistente');
  });

  it('no introduce la expresión prohibida en ningún idioma', () => {
    for (const idioma of IDIOMAS) {
      for (const texto of Object.values(TRADUCCIONES[idioma])) {
        expect(texto.toLowerCase()).not.toContain('pieza única');
      }
    }
  });

  it('traducirCategoria traduce categorías comunes y hace fallback limpio al original', () => {
    expect(traducirCategoria('Sillas', 'es')).toBe('Sillas');
    expect(traducirCategoria('Sillas', 'ca')).toBe('Cadires');
    expect(traducirCategoria('Sillas', 'en')).toBe('Chairs');
    expect(traducirCategoria('Sillas', 'fr')).toBe('Chaises');
    expect(traducirCategoria('Lámparas', 'fr')).toBe('Lampes');
    expect(traducirCategoria('Decoración y hogar', 'en')).toBe('Home & Decor');
    expect(traducirCategoria('Categoría inventada', 'fr')).toBe('Categoría inventada');
    expect(traducirCategoria('', 'fr')).toBe('');
  });

  it('traducirCampoMueble usa traducciones[lang][campo] con fallback al original o a traducirCategoria', () => {
    const mueble = {
      nombre: 'Aparador de roble',
      descripcion: 'Restaurado a mano.',
      material: 'Roble macizo',
      categoria: 'Aparadores',
      traducciones: {
        en: { nombre: 'Oak sideboard', material: 'Solid oak' },
        fr: { nombre: 'Buffet en chêne', descripcion: 'Restauré à la main.' },
      },
    };

    expect(traducirCampoMueble(mueble, 'nombre', 'es')).toBe('Aparador de roble');
    expect(traducirCampoMueble(mueble, 'nombre', 'en')).toBe('Oak sideboard');
    expect(traducirCampoMueble(mueble, 'nombre', 'fr')).toBe('Buffet en chêne');
    expect(traducirCampoMueble(mueble, 'descripcion', 'en')).toBe('Restaurado a mano.');
    expect(traducirCampoMueble(mueble, 'descripcion', 'fr')).toBe('Restauré à la main.');
    expect(traducirCampoMueble(mueble, 'material', 'ca')).toBe('Roble macizo');
    expect(traducirCampoMueble(mueble, 'categoria', 'ca')).toBe('Aparadors');
    expect(traducirCampoMueble(mueble, 'categoria', 'fr')).toBe('Buffets');
    expect(traducirCampoMueble(null, 'nombre', 'fr')).toBe('');
  });
});
