const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
require('./helpers/testEnv');

process.env.JWT_SECRET = 'secreto-stock-ficha-test';
process.env.MOSTRAR_PRECIOS = 'true';
process.env.STRIPE_SECRET_KEY = 'sk_test_stock';

const supabase = require('../data/supabase');
const stripeUtil = require('../utils/stripe');
const email = require('../utils/email');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');
const { procesarSesionPagada } = require('../utils/pagos');
const { construirMetadataPago, leerItemsDeMetadata } = require('../utils/metadataStripe');

const tokenAdmin = jwt.sign(
  { email: 'admin@test.com', nombre: 'Admin', rol: 'admin' },
  process.env.JWT_SECRET
);

let fake;
let crearSesionStripe;

beforeEach(() => {
  fake = crearFakeSupabase({
    categorias: [{ id: 11, nombre: 'Sillas', codigo: 'SIL' }],
    muebles: [
      {
        id: 'm-multi',
        nombre: 'Silla Bistro',
        categoria: 'Sillas',
        descripcion: 'Silla clásica de madera curvada.',
        precio_venta: 120,
        precio_alquiler_dia: 10,
        imagenes: [],
        estado: 'disponible',
        referencia: 'NAV-SIL-001',
        stock: 5,
        material: 'Haya maciza',
        epoca: 'Años 60',
        medidas: '45 x 45 x 82 cm'
      },
      {
        id: 'm-uno',
        nombre: 'Butaca única',
        categoria: 'Sillas',
        descripcion: 'Butaca restaurada.',
        precio_venta: 300,
        precio_alquiler_dia: null,
        imagenes: [],
        estado: 'disponible',
        referencia: 'NAV-SIL-002',
        stock: 1
      }
    ]
  });
  mock.method(supabase, 'from', fake.from);
  crearSesionStripe = mock.fn(async () => ({ url: 'https://checkout.stripe.test/s1' }));
  mock.method(stripeUtil, 'getStripe', () => ({
    checkout: { sessions: { create: crearSesionStripe } }
  }));
  mock.method(email, 'enviarNotificacionVenta', async () => {});
  mock.method(email, 'enviarConfirmacionCliente', async () => {});
  mock.method(email, 'enviarAlertaAdmin', async () => {});
  mock.method(console, 'error', () => {});
});

afterEach(() => mock.restoreAll());

describe('Stock multi-unidad y ficha técnica real', () => {
  test('POST /api/muebles y PUT /api/muebles/:id guardan y validan stock, material, epoca y medidas', async () => {
    const crear = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Taburete taller')
      .field('categoria', 'Sillas')
      .field('descripcion', 'Taburete industrial')
      .field('stock', '8')
      .field('material', 'Acero y roble')
      .field('epoca', 'Años 50')
      .field('medidas', '35 x 35 x 65 cm');

    assert.equal(crear.status, 201);
    const id = crear.body.data[0].id;
    assert.equal(crear.body.data[0].stock, 8);
    assert.equal(crear.body.data[0].material, 'Acero y roble');
    assert.equal(crear.body.data[0].epoca, 'Años 50');
    assert.equal(crear.body.data[0].medidas, '35 x 35 x 65 cm');

    const invalido = await request(app)
      .post('/api/muebles')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('nombre', 'Taburete')
      .field('categoria', 'Sillas')
      .field('stock', '-2');
    assert.equal(invalido.status, 400);

    const editar = await request(app)
      .put(`/api/muebles/${id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .field('stock', '12')
      .field('material', '');
    assert.equal(editar.status, 200);
    assert.equal(editar.body.data[0].stock, 12);
    assert.equal(editar.body.data[0].material, null);
  });

  test('fallback 42703 si la BD aún no tiene las columnas nuevas en lectura pública y carrito', async () => {
    const originalFrom = fake.from;
    mock.method(supabase, 'from', (tabla) => {
      const builder = originalFrom(tabla);
      if (tabla !== 'muebles') return builder;
      const origSelect = builder.select;
      builder.select = (cols, opts) => {
        const q = origSelect(cols, opts);
        if (typeof cols === 'string' && cols.includes('stock')) {
          const origThen = q.then;
          q.then = (res) => origThen(() => res({ data: null, error: { code: '42703' } }));
        }
        return q;
      };
      return builder;
    });

    const lista = await request(app).get('/api/muebles');
    assert.equal(lista.status, 200);
    assert.equal(lista.body.length, 2);

    const detalle = await request(app).get('/api/muebles/m-uno');
    assert.equal(detalle.status, 200);

    const pago = await request(app)
      .post('/api/muebles/crear-sesion-pago')
      .send({ items: [{ productId: 'm-uno', modalidad: 'compra', cantidad: 1 }] });
    assert.equal(pago.status, 200);
  });

  test('crear-sesion-pago acepta varias unidades hasta el stock disponible y rechaza si se excede', async () => {
    const ok = await request(app)
      .post('/api/muebles/crear-sesion-pago')
      .send({ items: [{ productId: 'm-multi', modalidad: 'compra', cantidad: 3 }] });

    assert.equal(ok.status, 200);
    const args = crearSesionStripe.mock.calls[0].arguments[0];
    assert.equal(args.line_items[0].quantity, 3);
    assert.deepEqual(leerItemsDeMetadata(args.metadata), [
      { productId: 'm-multi', modalidad: 'compra', q: 3 }
    ]);

    const exceso = await request(app)
      .post('/api/muebles/crear-sesion-pago')
      .send({ items: [{ productId: 'm-multi', modalidad: 'compra', cantidad: 6 }] });
    assert.equal(exceso.status, 400);
    assert.match(exceso.body.error, /Solo quedan 5 unidades disponibles/);
  });

  test('crear-sesion-pago suma las unidades de una misma pieza repartidas en varias líneas', async () => {
    const repartido = await request(app)
      .post('/api/muebles/crear-sesion-pago')
      .send({
        items: [
          { productId: 'm-multi', modalidad: 'compra', cantidad: 3 },
          { productId: 'm-multi', modalidad: 'compra', cantidad: 3 }
        ]
      });
    assert.equal(repartido.status, 400);
    assert.match(repartido.body.error, /Solo quedan 5 unidades disponibles/);
  });

  test('procesarSesionPagada descuenta stock parcial manteniendo disponible y marca vendido al agotarse', async () => {
    const meta1 = construirMetadataPago({
      items: [{ productId: 'm-multi', modalidad: 'compra', cantidad: 2 }],
      clienteInfo: { nombre: 'Ana', email: 'ana@test.com' }
    });
    await procesarSesionPagada({
      id: 'cs_multi_1',
      amount_total: 24000,
      customer_details: { email: 'ana@test.com', name: 'Ana' },
      metadata: meta1
    });

    const sillaTras1 = fake.tablas.muebles.find((m) => m.id === 'm-multi');
    assert.equal(sillaTras1.stock, 3);
    assert.equal(sillaTras1.estado, 'disponible');
    assert.equal(fake.tablas.pedidos[0].items[0].cantidad, 2);

    const meta2 = construirMetadataPago({
      items: [{ productId: 'm-multi', modalidad: 'compra', cantidad: 3 }],
      clienteInfo: { nombre: 'Luis', email: 'luis@test.com' }
    });
    await procesarSesionPagada({
      id: 'cs_multi_2',
      amount_total: 36000,
      customer_details: { email: 'luis@test.com', name: 'Luis' },
      metadata: meta2
    });

    const sillaTras2 = fake.tablas.muebles.find((m) => m.id === 'm-multi');
    assert.equal(sillaTras2.stock, 0);
    assert.equal(sillaTras2.estado, 'vendido');
  });
});
