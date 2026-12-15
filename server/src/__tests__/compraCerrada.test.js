// COMPRAS_ACTIVAS: con los precios a la vista (MOSTRAR_PRECIOS=true), el catálogo puede seguir siendo
// solo informativo. Sin "true", POST /api/muebles/crear-sesion-pago responde 403 sin leer la base de
// datos ni llamar a Stripe, y las lecturas públicas siguen enseñando los precios. testEnv.js la pone a
// "true" para el resto de tests: aquí se cambia en cada caso y se restaura al acabar.
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
require('./helpers/testEnv');

const supabase = require('../data/supabase');
const stripeUtil = require('../utils/stripe');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');
const { comprasActivas } = require('../utils/precios');

const ID = '11111111-2222-4333-8444-555555555555';
const MUEBLES = [
  {
    id: ID,
    nombre: 'Aparador de roble',
    categoria: 'Mesas',
    descripcion: 'Restaurado',
    precio_venta: 450,
    precio_alquiler_dia: 20,
    imagenes: [],
    estado: 'disponible',
    referencia: 'NAV-MES-001',
    created_at: '2026-09-01T10:00:00Z'
  }
];
const carrito = {
  items: [{ productId: ID, nombre: 'Aparador de roble', modalidad: 'compra', cantidad: 1 }],
  clienteInfo: { nombre: 'Ana', email: 'ana@test.com', telefono: '600000000', direccion: 'Calle 1' }
};

const originales = {
  COMPRAS_ACTIVAS: process.env.COMPRAS_ACTIVAS,
  MOSTRAR_PRECIOS: process.env.MOSTRAR_PRECIOS
};
const poner = (nombre, valor) => {
  if (valor === undefined) delete process.env[nombre];
  else process.env[nombre] = valor;
};
let fake;
beforeEach(() => {
  fake = crearFakeSupabase({ muebles: MUEBLES });
  mock.method(supabase, 'from', fake.from);
  poner('MOSTRAR_PRECIOS', 'true');
});
afterEach(() => {
  mock.restoreAll();
  for (const [nombre, valor] of Object.entries(originales)) poner(nombre, valor);
});

describe('COMPRAS_ACTIVAS: qué cuenta como "compra encendida"', () => {
  for (const [valor, esperado] of [
    ['true', true],
    [undefined, false],
    ['', false],
    ['false', false],
    ['TRUE', false],
    ['1', false]
  ]) {
    test(`${JSON.stringify(valor)} -> ${esperado ? 'encendida' : 'apagada'}`, () => {
      poner('COMPRAS_ACTIVAS', valor);
      assert.equal(comprasActivas(), esperado);
    });
  }
});

describe('POST /api/muebles/crear-sesion-pago con la compra online apagada', () => {
  for (const valor of [undefined, 'false']) {
    test(`COMPRAS_ACTIVAS=${valor}: 403 que manda a contacto, sin base de datos ni Stripe`, async () => {
      poner('COMPRAS_ACTIVAS', valor);
      const getStripe = mock.method(stripeUtil, 'getStripe', () => {
        throw new Error('no debería llamarse');
      });
      const res = await request(app).post('/api/muebles/crear-sesion-pago').send(carrito);

      assert.equal(res.status, 403);
      assert.match(res.body.error, /compra online no está disponible/);
      assert.equal(getStripe.mock.callCount(), 0);
      assert.equal(fake.escrituras.length, 0);
    });
  }

  test('los precios se siguen viendo en el catálogo público', async () => {
    poner('COMPRAS_ACTIVAS', undefined);
    const res = await request(app).get(`/api/muebles/${ID}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.precio_venta, 450);
  });

  test('con COMPRAS_ACTIVAS=true sigue el camino de siempre (sin Stripe configurado, 503)', async () => {
    poner('COMPRAS_ACTIVAS', 'true');
    mock.method(stripeUtil, 'getStripe', () => null);
    const res = await request(app).post('/api/muebles/crear-sesion-pago').send(carrito);
    assert.equal(res.status, 503);
  });
});
