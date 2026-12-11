// @vitest-environment node
// (sin DOM: así import.meta.url es la ruta del archivo y se puede comprobar client/public/audio)
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { CANCIONES, CONSULTA_ESCRITORIO } from './musica';

const audio = new URL('../../public/audio/', import.meta.url);
// Un mp3 de 128 kbps de 6 minutos pesa unos 6 MB; más que esto es que no se ha recomprimido.
const MAX_BYTES = 7 * 1024 * 1024;

describe('canciones de la música de fondo', () => {
  it('hay canciones (si no, el reproductor no aparece)', () => {
    expect(CANCIONES.length).toBeGreaterThanOrEqual(2);
  });

  it('cada canción tiene título, artista, su mp3 en public/audio y su número de Pixabay', () => {
    CANCIONES.forEach((c) => {
      expect(c.titulo, JSON.stringify(c)).toBeTruthy();
      expect(c.artista, c.titulo).toBeTruthy();
      // Desde la propia web: así no hay que abrir ningún origen en la CSP (client/vercel.json).
      expect(c.url, c.titulo).toMatch(/^\/audio\/[a-z0-9-]+\.mp3$/);
      expect(Number.isInteger(c.pixabay) && c.pixabay > 0, `${c.titulo}: número de Pixabay`).toBe(true);
      const archivo = statSync(new URL(c.url.replace('/audio/', ''), audio));
      expect(archivo.size, c.url).toBeGreaterThan(0);
      expect(archivo.size, `${c.url} pesa demasiado`).toBeLessThanOrEqual(MAX_BYTES);
    });
  });

  it('no repite canciones', () => {
    const urls = CANCIONES.map((c) => c.url);
    expect(new Set(urls).size).toBe(urls.length);
    const numeros = CANCIONES.map((c) => c.pixabay);
    expect(new Set(numeros).size).toBe(numeros.length);
  });

  it('no sobra ningún mp3 en public/audio (se subiría a la web sin usarse)', () => {
    const usados = CANCIONES.map((c) => c.url.replace('/audio/', '')).sort();
    expect(readdirSync(audio).filter((f) => f.endsWith('.mp3')).sort()).toEqual(usados);
  });
});

describe('cuándo sale el reproductor', () => {
  // jsdom no evalúa media queries (los tests del componente simulan matchMedia), así que aquí solo se
  // puede vigilar la consulta. Con el puntero principal no salía en portátiles con pantalla táctil.
  it('basta con tener algún ratón o touchpad, aunque el puntero principal sea táctil', () => {
    expect(CONSULTA_ESCRITORIO).toMatch(/\(any-pointer: fine\)/);
    expect(CONSULTA_ESCRITORIO).not.toMatch(/(^|[^-])(pointer|hover):/);
  });

  // Con un bloqueador de avisos de cookies, el aviso sigue en la página pero oculto, y nunca se cierra:
  // si el botón se escondiera mientras existe el aviso, esa persona no lo vería nunca (13 oct 2026).
  it('el aviso de cookies no esconde el botón: lo sube encima con --alto-aviso-cookies', () => {
    const css = readFileSync(new URL('../styles/MusicaDeFondo.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/cookie-banner/);
    expect(css.match(/bottom:\s*calc\(\d+px \+ var\(--alto-aviso-cookies, 0px\) \+ var\(--alto-barra-admin, 0px\) \+ var\(--alto-barra-sticky, 0px\)\);/g)).toHaveLength(2);
  });

  // La barra de modo admin de la ficha (BarraAdmin.jsx, 21 oct 2026) va abajo: el botón se sube encima.
  it('tampoco lo tapa la barra de modo admin: lo sube con --alto-barra-admin', () => {
    const css = readFileSync(new URL('../styles/MusicaDeFondo.css', import.meta.url), 'utf8');
    expect(css.match(/var\(--alto-barra-admin, 0px\)/g)).toHaveLength(2);
  });
});
