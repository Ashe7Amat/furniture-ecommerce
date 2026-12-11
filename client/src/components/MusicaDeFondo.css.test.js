// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles/MusicaDeFondo.css', import.meta.url), 'utf8');
const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');

const regla = (bloque, selector) => {
  const inicio = bloque.indexOf(`${selector} {`);
  expect(inicio).toBeGreaterThanOrEqual(0);
  return bloque.slice(inicio, bloque.indexOf('}', inicio));
};

const movil = sinComentarios.slice(
  sinComentarios.indexOf('@media (max-width: 600px)'),
  sinComentarios.indexOf('@media (max-width: 400px)')
);

describe('MusicaDeFondo.css — convivencia con barra sticky inferior', () => {
  it('la regla base de .musica-boton / .musica-panel suma --alto-barra-sticky en bottom', () => {
    const base = regla(sinComentarios, '.musica-boton,\n.musica-panel');
    expect(base).toMatch(
      /bottom:\s*calc\(24px \+ var\(--alto-aviso-cookies, 0px\) \+ var\(--alto-barra-admin, 0px\) \+ var\(--alto-barra-sticky, 0px\)\);/
    );
  });

  it('la regla @media (max-width: 600px) también suma --alto-barra-sticky en bottom', () => {
    expect(movil).not.toBe('');
    const mov = regla(movil, '.musica-boton,\n  .musica-panel');
    expect(mov).toMatch(
      /bottom:\s*calc\(16px \+ var\(--alto-aviso-cookies, 0px\) \+ var\(--alto-barra-admin, 0px\) \+ var\(--alto-barra-sticky, 0px\)\);/
    );
  });

  it('usa únicamente tokens CSS sin colores literales', () => {
    expect(sinComentarios.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull();
    expect(sinComentarios.match(/\b(rgb|rgba|hsl|hsla)\((?!var\()/g)).toBeNull();
    expect(sinComentarios.match(/:\s*[^;]*\b(black|white)\s*[;!]/g)).toBeNull();
  });
});
