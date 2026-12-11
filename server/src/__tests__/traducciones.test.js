const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
require('./helpers/testEnv');

process.env.JWT_SECRET = 'secreto-traducciones-test';
process.env.MOSTRAR_PRECIOS = 'true';

const supabase = require('../data/supabase');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');

const tokenAdmin = jwt.sign(
  { email: 'admin@test.com', nombre: 'Admin', rol: 'admin' },
  process.env.JWT_SECRET
);

let fake;

beforeEach(() => {
  fake = crearFakeSupabase({
    categorias: [{ id: 11, nombre: 'Sillas', codigo: 'SIL' }],
    muebles: [
      {
        id: 'm-trad',
        nombre: 'Silla Bistro',
        categoria: 'Sillas',
        descripcion: 'Silla clásica de madera curvada.',
        precio_venta: 120,
        precio_alquiler_dia: 10,
        imagenes: [],
        estado: 'disponible',
        referencia: 'NAV-SIL-001',
        stock: 2,
        material: 'Haya maciza',
        epoca: 'Años 60',
        medidas: '45 x 45 x 82 cm',
        traducciones: {
          en: { nombre: 'Bistro Chair', material: 'Solid beech' },
          fr: { nombre: 'Chaise Bistrot', descripcion: 'Chaise classique en bois courbé.' }
        }
      }
    ]
  });
  mock.method(supabase, 'from', fake.from);
  mock.method(console, 'error', () => {});
});

afterEach(() => mock.restoreAll());

describe('Traducciones opcionales por mueble (jsonb)', () => {
  test('POST /api/muebles y PUT /api/muebles/:id validan, normalizan y guardan traducciones', async () => {
    const traducciones = {
      ca: { nombre: '  Cadira de fusta  ', epoca: 'Anys 60' },
      en: { nombre: 'Wooden Chair', descripcion: '   ', material: 'Oak' },
      fr: { nombre: 'Chaise en bois', material: 'Chêne massif' }
    };

    const crear = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Silla de madera')
      .field('categoria', 'Sillas')
      .field('descripcion', 'Silla restaurada')
      .field('traducciones', JSON.stringify(traducciones));

    assert.equal(crear.status, 201);
    const creada = crear.body.data[0];
    assert.deepEqual(creada.traducciones, {
      ca: { nombre: 'Cadira de fusta', epoca: 'Anys 60' },
      en: { nombre: 'Wooden Chair', material: 'Oak' },
      fr: { nombre: 'Chaise en bois', material: 'Chêne massif' }
    });

    const editar = await request(app)
      .put(`/api/muebles/${creada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('traducciones', '');
    assert.equal(editar.status, 200);
    assert.deepEqual(editar.body.data[0].traducciones, {});
  });

  test('rechaza con 400 formatos inválidos o longitudes excesivas en traducciones', async () => {
    const jsonMalo = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Mesa')
      .field('categoria', 'Sillas')
      .field('traducciones', '{no-json');
    assert.equal(jsonMalo.status, 400);

    const arrayMalo = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Mesa')
      .field('categoria', 'Sillas')
      .field('traducciones', '[]');
    assert.equal(arrayMalo.status, 400);

    const bloqueMalo = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Mesa')
      .field('categoria', 'Sillas')
      .field('traducciones', JSON.stringify({ en: 'texto' }));
    assert.equal(bloqueMalo.status, 400);

    const campoNoTexto = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Mesa')
      .field('categoria', 'Sillas')
      .field('traducciones', JSON.stringify({ fr: { nombre: 123 } }));
    assert.equal(campoNoTexto.status, 400);

    const largo = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Mesa')
      .field('categoria', 'Sillas')
      .field('traducciones', JSON.stringify({ en: { nombre: 'a'.repeat(201) } }));
    assert.equal(largo.status, 400);
  });

  test('GET /api/muebles y GET /api/muebles/:id devuelven traducciones y hacen fallback 42703 si falta la columna', async () => {
    const normal = await request(app).get('/api/muebles/m-trad');
    assert.equal(normal.status, 200);
    assert.equal(normal.body.traducciones.fr.nombre, 'Chaise Bistrot');

    const originalFrom = fake.from;
    mock.method(supabase, 'from', (tabla) => {
      const builder = originalFrom(tabla);
      if (tabla !== 'muebles') return builder;
      const origSelect = builder.select;
      builder.select = (cols, opts) => {
        const q = origSelect(cols, opts);
        if (typeof cols === 'string' && cols.includes('traducciones')) {
          const origThen = q.then;
          q.then = (res) => origThen(() => res({ data: null, error: { code: '42703' } }));
        }
        return q;
      };
      return builder;
    });

    const fallbackLista = await request(app).get('/api/muebles');
    assert.equal(fallbackLista.status, 200);
    assert.equal(fallbackLista.body[0].stock, 2);
    assert.equal(fallbackLista.body[0].traducciones, undefined);

    const fallbackAdmin = await request(app)
      .get('/api/admin/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    assert.equal(fallbackAdmin.status, 200);
    assert.equal(fallbackAdmin.body[0].material, 'Haya maciza');
  });
});
