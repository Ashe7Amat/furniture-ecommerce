// @vitest-environment node
// (sin DOM: así import.meta.url es la ruta del archivo y se pueden leer vercel.json e index.html)
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

// SEO del catálogo (28 oct 2026): el sitemap lo genera la API (server/src/controllers/
// sitemapController.js) con todas las fichas, y la web lo sirve en su propio dominio con un rewrite.
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const vercel = JSON.parse(leer('../vercel.json'));

describe('sitemap.xml', () => {
  it('se sirve desde la API (/sitemap.xml), con un rewrite que va antes del de la SPA', () => {
    const indice = vercel.rewrites.findIndex((r) => r.source === '/sitemap.xml');
    expect(vercel.rewrites[indice]?.destination).toBe('https://nave5-api.vercel.app/sitemap.xml');
    expect(indice).toBeLessThan(vercel.rewrites.findIndex((r) => r.source === '/(.*)'));
  });

  it('no queda un sitemap fijo en public/ (Vercel lo serviría antes que el rewrite)', () => {
    expect(existsSync(new URL('../public/sitemap.xml', import.meta.url))).toBe(false);
  });

  it('robots.txt sigue apuntando a él', () => {
    expect(leer('../public/robots.txt')).toContain('Sitemap: https://www.nave5barcelona.com/sitemap.xml');
  });
});

describe('bots sociales Open Graph (vercel.json)', () => {
  const indiceSpa = vercel.rewrites.findIndex((r) => r.source === '/(.*)');

  it('redirecciona /mueble/:slugOrId y /producto/:slugOrId para bots sociales antes del fallback SPA', () => {
    const rutas = ['/mueble/:slugOrId', '/producto/:slugOrId'];

    for (const ruta of rutas) {
      const indice = vercel.rewrites.findIndex((r) => r.source === ruta);
      expect(indice).toBeGreaterThan(-1);
      expect(indice).toBeLessThan(indiceSpa);

      const regla = vercel.rewrites[indice];
      expect(regla.destination).toBe('https://nave5-api.vercel.app/og/mueble/:slugOrId');
      expect(Array.isArray(regla.has)).toBe(true);
      const uaCondicion = regla.has.find((h) => h.type === 'header' && h.key === 'user-agent');
      expect(uaCondicion).toBeDefined();
      expect(uaCondicion.value).toContain('whatsapp');
      expect(uaCondicion.value).toContain('facebookexternalhit');
      expect(uaCondicion.value).toContain('twitterbot');
      expect(uaCondicion.value).toContain('telegrambot');
      expect(uaCondicion.value).not.toMatch(/googlebot|bingbot/i);
    }
  });
});

describe('index.html', () => {
  const html = leer('../index.html');

  it('sin canonical ni og:url fijos (H34: dirían que todas las rutas son la portada)', () => {
    expect(html).not.toMatch(/rel="canonical"|og:url/);
  });
});

describe('datos de la tienda (Home.jsx)', () => {
  const home = leer('./pages/Home.jsx');

  it('sin el teléfono ni el horario de ejemplo de brand.config.js', () => {
    expect(home).not.toMatch(/930 00 00 00|openingHours|telephone/);
  });
});

// Revisión 15 dic 2026: el correo de bienvenida enlaza a https://www.nave5barcelona.com/api/newsletter/baja,
// pero ese dominio es el de la web: sin este rewrite el enlace caía en la SPA y la baja no se hacía.
describe('baja de la newsletter (vercel.json)', () => {
  it('/api/newsletter/baja se reenvía a la API antes del fallback de la SPA', () => {
    const indice = vercel.rewrites.findIndex((r) => r.source === '/api/newsletter/baja');
    expect(vercel.rewrites[indice]?.destination).toBe('https://nave5-api.vercel.app/api/newsletter/baja');
    expect(indice).toBeLessThan(vercel.rewrites.findIndex((r) => r.source === '/(.*)'));
  });
});
