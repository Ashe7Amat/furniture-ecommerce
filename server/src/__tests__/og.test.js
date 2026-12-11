const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
require('./helpers/testEnv');
const { BRAND } = require('../config/brand.config');
const supabase = require('../data/supabase');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');
const {
  escaparHtml,
  descripcionParaOg,
  imagenParaOg,
  obtenerOgMueble
} = require('../controllers/ogController');

const UUID_PRUEBA = '123e4567-e89b-12d3-a456-426614174000';
const ENV_PRECIOS_ORIGINAL = process.env.MOSTRAR_PRECIOS;

afterEach(() => {
  mock.restoreAll();
  process.env.MOSTRAR_PRECIOS = ENV_PRECIOS_ORIGINAL;
});

describe('GET /og/mueble/:id', () => {
  let fake;
  let columnasPedidas;

  beforeEach(() => {
    process.env.MOSTRAR_PRECIOS = 'true';
    fake = crearFakeSupabase({
      muebles: [
        {
          id: UUID_PRUEBA,
          nombre: 'Silla Tolix Industrial',
          categoria: 'Sillas y asientos',
          descripcion:
            'Silla metálica francesa de los años 50 con pátina original en acabado acero cepillado y estructura remachada en perfecto estado.',
          precio_venta: 185,
          precio_alquiler_dia: 25,
          imagenes: ['https://cdn.example.com/tolix.jpg'],
          estado: 'disponible',
          referencia: 'NAV-SIL-001',
          medidas: '45 x 45 x 85 cm'
        },
        {
          id: 'm1',
          nombre: 'Mesa Corta',
          categoria: 'Mesas',
          descripcion: 'Madera maciza de roble.',
          precio_venta: null,
          precio_alquiler_dia: 40,
          imagenes: [],
          estado: 'disponible',
          referencia: 'NAV-MES-001',
          medidas: null
        },
        {
          id: 'm-trad',
          nombre: 'Consola <script>alert(1)</script> "Especial" & \'Única\'',
          categoria: 'Mesas',
          descripcion: '...',
          precio_venta: 320,
          precio_alquiler_dia: null,
          imagenes: ['javascript:alert(1)'],
          estado: 'disponible',
          referencia: 'NAV-CON-001',
          medidas: null
        }
      ]
    });

    columnasPedidas = [];
    mock.method(supabase, 'from', (tabla) => {
      const consulta = fake.from(tabla);
      const select = consulta.select.bind(consulta);
      consulta.select = (columnas, ...resto) => {
        columnasPedidas.push(columnas);
        return select(columnas, ...resto);
      };
      return consulta;
    });
  });

  test('sirve HTML Open Graph completo por UUID plano y por slug-UUID con precios visibles', async () => {
    const resSlug = await request(app).get(`/og/mueble/silla-tolix-industrial-${UUID_PRUEBA}`);
    assert.equal(resSlug.status, 200);
    assert.match(resSlug.headers['content-type'], /^text\/html; charset=utf-8/i);
    assert.match(resSlug.headers['cache-control'], /^public, max-age=300/);
    assert.equal(resSlug.headers['content-security-policy'], "default-src 'none'");
    assert.match(resSlug.headers['strict-transport-security'], /max-age=63072000/);
    assert.equal(resSlug.headers['x-content-type-options'], 'nosniff');
    assert.equal(resSlug.headers['x-frame-options'], 'DENY');

    const html = resSlug.text;
    assert.ok(html.includes(`<title>Silla Tolix Industrial | ${BRAND.nombre}</title>`));
    assert.ok(
      html.includes(
        `<link rel="canonical" href="${BRAND.web}/mueble/silla-tolix-industrial-${UUID_PRUEBA}" />`
      )
    );
    assert.ok(html.includes('<meta property="og:type" content="product" />'));
    assert.ok(html.includes(`<meta property="og:site_name" content="${BRAND.nombre}" />`));
    assert.ok(
      html.includes(
        `<meta property="og:title" content="Silla Tolix Industrial | ${BRAND.nombre}" />`
      )
    );
    assert.ok(
      html.includes('<meta property="og:image" content="https://cdn.example.com/tolix.jpg" />')
    );
    assert.ok(
      html.includes(
        `<meta property="og:url" content="${BRAND.web}/mueble/silla-tolix-industrial-${UUID_PRUEBA}" />`
      )
    );
    assert.ok(html.includes('<meta property="og:locale" content="es_ES" />'));
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
    assert.ok(html.includes('<meta property="product:price:amount" content="185.00" />'));
    assert.ok(html.includes('<meta property="product:price:currency" content="EUR" />'));
    assert.doesNotMatch(html, /<script|<style|<iframe/i);
    assert.doesNotMatch(html.toLowerCase(), /pieza única/);

    const resUuid = await request(app).get(`/og/mueble/${UUID_PRUEBA}`);
    assert.equal(resUuid.status, 200);
    assert.ok(
      resUuid.text.includes(
        `<link rel="canonical" href="${BRAND.web}/mueble/silla-tolix-industrial-${UUID_PRUEBA}" />`
      )
    );
  });

  test('oculta etiquetas de precio cuando MOSTRAR_PRECIOS no es true', async () => {
    process.env.MOSTRAR_PRECIOS = 'false';

    const res = await request(app).get(`/og/mueble/${UUID_PRUEBA}`);
    assert.equal(res.status, 200);
    assert.doesNotMatch(res.text, /product:price:amount|product:price:currency|185/);
  });

  test('soporta IDs cortos sin UUID (m1 y slug-m1) y fallback a ID con guion (m-trad)', async () => {
    const resCorto = await request(app).get('/og/mueble/mesa-corta-m1');
    assert.equal(resCorto.status, 200);
    assert.ok(
      resCorto.text.includes(`<meta property="og:image" content="${BRAND.web}/og-image.png" />`)
    );
    assert.ok(
      resCorto.text.includes(`Mesa Corta. Madera maciza de roble. Disponible en ${BRAND.nombre}.`)
    );
    assert.doesNotMatch(resCorto.text, /product:price:amount/);

    const resGuion = await request(app).get('/og/mueble/m-trad');
    assert.equal(resGuion.status, 200);
    assert.ok(resGuion.text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(resGuion.text.includes('&quot;Especial&quot; &amp; &#39;Única&#39;'));
    assert.ok(
      resGuion.text.includes(`<meta property="og:image" content="${BRAND.web}/og-image.png" />`)
    );
    assert.doesNotMatch(resGuion.text, /<script>alert/);
  });

  test('reintenta sin la columna medidas si PostgreSQL devuelve 42703', async () => {
    let intentos = 0;
    fake.fallos['muebles.select'] = () => {
      intentos += 1;
      if (intentos === 1) {
        return { code: '42703', message: 'column muebles.medidas does not exist' };
      }
      return null;
    };

    const res = await request(app).get(`/og/mueble/${UUID_PRUEBA}`);
    assert.equal(res.status, 200);
    assert.equal(columnasPedidas.length, 2);
    assert.ok(columnasPedidas[0].includes('medidas'));
    assert.ok(!columnasPedidas[1].includes('medidas'));
    assert.ok(res.text.includes('Silla Tolix Industrial'));
  });

  test('devuelve 404 con noindex, no-store y metadatos de marca si la pieza no existe', async () => {
    const res = await request(app).get('/og/mueble/no-existe-00000000-0000-0000-0000-000000000000');
    assert.equal(res.status, 404);
    assert.match(res.headers['content-type'], /^text\/html; charset=utf-8/i);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.ok(res.text.includes('<meta name="robots" content="noindex" />'));
    assert.ok(res.text.includes('<meta property="og:type" content="website" />'));
    assert.ok(res.text.includes(`<title>${BRAND.nombre} | ${BRAND.eslogan}</title>`));
    assert.ok(
      res.text.includes(`<meta property="og:image" content="${BRAND.web}/og-image.png" />`)
    );
  });

  test('devuelve 404 si el parámetro queda vacío tras limpiar espacios', async () => {
    const headers = {};
    const salida = { status: null, body: null };
    const req = { params: { id: '   ' } };
    const res = {
      set(k, v) {
        headers[k] = v;
      },
      status(code) {
        salida.status = code;
        return this;
      },
      send(body) {
        salida.body = body;
        return this;
      }
    };

    await obtenerOgMueble(req, res);
    assert.equal(salida.status, 404);
    assert.equal(headers['Cache-Control'], 'no-store');
    assert.ok(salida.body.includes('<meta name="robots" content="noindex" />'));
  });

  test('si la base de datos falla, devuelve 200 con fallback de marca y caché corta', async () => {
    fake.fallos['muebles.select'] = { message: 'conexión caída' };
    const errores = [];
    mock.method(console, 'error', (...args) => errores.push(args.join(' ')));

    const res = await request(app).get(`/og/mueble/${UUID_PRUEBA}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers['cache-control'], 'public, max-age=60');
    assert.ok(res.text.includes(`<title>${BRAND.nombre} | ${BRAND.eslogan}</title>`));
    assert.ok(
      res.text.includes(`<meta property="og:image" content="${BRAND.web}/og-image.png" />`)
    );
    assert.doesNotMatch(res.text, /noindex/);
    assert.equal(errores.length, 1);
  });
});

describe('helpers de ogController', () => {
  test('escaparHtml neutraliza todos los caracteres peligrosos', () => {
    assert.equal(escaparHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;');
    assert.equal(escaparHtml(null), '');
  });

  test('descripcionParaOg formatea según longitud y nunca excede 150 caracteres', () => {
    const sinDesc = descripcionParaOg({ nombre: 'Banco' });
    assert.equal(sinDesc, `Banco — disponible en ${BRAND.nombre} (${BRAND.contacto.ciudad}).`);

    const soloNombreVacio = descripcionParaOg({});
    assert.equal(soloNombreVacio, `${BRAND.nombre} · ${BRAND.eslogan} (${BRAND.contacto.ciudad}).`);

    const largaSinEspacios = 'A'.repeat(200);
    const cortadaSinEspacios = descripcionParaOg({
      nombre: 'Pieza',
      descripcion: largaSinEspacios
    });
    assert.equal(cortadaSinEspacios.length, 150);
    assert.ok(cortadaSinEspacios.endsWith('…'));

    const largaConEspacios =
      'Mesa de comedor extensible fabricada en madera maciza de nogal español con patas torneadas y acabado artesanal en aceite natural para salón amplio y luminoso.';
    const cortada = descripcionParaOg({ nombre: 'Mesa', descripcion: largaConEspacios });
    assert.ok(cortada.length <= 150);
    assert.ok(cortada.endsWith('…'));
  });

  test('imagenParaOg acepta http/https y rechaza esquemas inseguros o relativos', () => {
    assert.equal(imagenParaOg([' https://cdn.test/a.jpg ']), 'https://cdn.test/a.jpg');
    assert.equal(imagenParaOg(['http://cdn.test/a.jpg']), 'http://cdn.test/a.jpg');
    assert.equal(imagenParaOg(['data:image/png;base64,abc']), `${BRAND.web}/og-image.png`);
    assert.equal(imagenParaOg(['/img/local.jpg']), `${BRAND.web}/og-image.png`);
    assert.equal(imagenParaOg(null), `${BRAND.web}/og-image.png`);
  });
});
