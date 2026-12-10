const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
require('./helpers/testEnv');

const supabase = require('../data/supabase');
const email = require('../utils/email');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');

let fake;
let envioBienvenida;
let registroErrores;
let registroWarns;

beforeEach(() => {
  fake = crearFakeSupabase();
  mock.method(supabase, 'from', fake.from);
  envioBienvenida = mock.method(email, 'enviarBienvenidaNewsletter', async () => {});
  registroErrores = mock.method(console, 'error', () => {});
  registroWarns = mock.method(console, 'warn', () => {});
});

afterEach(() => mock.restoreAll());

describe('POST /api/newsletter', () => {
  test('registra un email nuevo (normalizado), manda correo de bienvenida y responde 201', async () => {
    const res = await request(app)
      .post('/api/newsletter')
      .send({ email: '  Ana.Lopez@Example.COM  ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.match(res.body.message, /Gracias por suscribirte/i);
    assert.equal(fake.tablas.newsletter_suscriptores.length, 1);
    assert.equal(fake.tablas.newsletter_suscriptores[0].email, 'ana.lopez@example.com');
    assert.equal(envioBienvenida.mock.callCount(), 1);
    assert.deepEqual(envioBienvenida.mock.calls[0].arguments[0], {
      email: 'ana.lopez@example.com'
    });
  });

  test('si el email ya está suscrito (23505), responde 200 idempotente sin reenviar correo', async () => {
    fake = crearFakeSupabase({
      newsletter_suscriptores: [{ id: 'n-1', email: 'repetido@example.com' }]
    });
    mock.method(supabase, 'from', fake.from);

    const res = await request(app).post('/api/newsletter').send({ email: 'REPETIDO@example.com' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.yaSuscrito, true);
    assert.equal(envioBienvenida.mock.callCount(), 0);
  });

  test('honeypot relleno: responde 200 sin guardar ni enviar nada', async () => {
    const res = await request(app)
      .post('/api/newsletter')
      .send({ email: 'bot@spam.test', web: 'https://spam.invalid' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(fake.tablas.newsletter_suscriptores.length, 0);
    assert.equal(envioBienvenida.mock.callCount(), 0);
  });

  test('email inválido o vacío responde 400 en castellano', async () => {
    const res = await request(app).post('/api/newsletter').send({ email: 'no-es-un-email' });

    assert.equal(res.status, 400);
    assert.match(res.body.error, /correo electrónico válido/i);
  });

  test('si la tabla aún no existe (42P01), avisa en log sin datos personales y envía correo', async () => {
    fake = crearFakeSupabase({
      fallos: {
        'newsletter_suscriptores.insert': { code: '42P01', message: 'relation does not exist' }
      }
    });
    mock.method(supabase, 'from', fake.from);

    const res = await request(app).post('/api/newsletter').send({ email: 'pendiente@example.com' });

    assert.equal(res.status, 201);
    assert.equal(registroWarns.mock.callCount(), 1);
    assert.equal(envioBienvenida.mock.callCount(), 1);
  });

  test('si falla la base de datos por otro motivo, responde 500 sin exponer detalles', async () => {
    fake = crearFakeSupabase({
      fallos: {
        'newsletter_suscriptores.insert': { code: 'XX000', message: 'connection lost' }
      }
    });
    mock.method(supabase, 'from', fake.from);

    const res = await request(app).post('/api/newsletter').send({ email: 'fallo@example.com' });

    assert.equal(res.status, 500);
    assert.doesNotMatch(res.body.error, /connection lost/);
    assert.equal(registroErrores.mock.callCount(), 1);
    assert.equal(envioBienvenida.mock.callCount(), 0);
  });
});
