const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
require('./helpers/testEnv');

process.env.JWT_SECRET = 'secreto-de-prueba-alertas-disponibilidad';

const supabase = require('../data/supabase');
const emailUtil = require('../utils/email');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');
const { notificarAlertasDisponibilidad } = require('../controllers/alertasController');

const ID_ALQUILADA = '11111111-1111-4111-8111-111111111111';
const ID_DISPONIBLE = '22222222-2222-4222-8222-222222222222';
const ID_VENDIDA = '33333333-3333-4333-8333-333333333333';
const ID_INEXISTENTE = '44444444-4444-4444-8444-444444444444';

const tokenAdmin = jwt.sign(
  { email: 'admin@test.com', nombre: 'Admin', rol: 'admin' },
  process.env.JWT_SECRET
);
const conAdmin = (req) => req.set('Authorization', `Bearer ${tokenAdmin}`);

let fake;
let envioAviso;
let registroErrores;
let registroWarns;

beforeEach(() => {
  fake = crearFakeSupabase({
    muebles: [
      {
        id: ID_ALQUILADA,
        nombre: 'Sofá Chester',
        categoria: 'Sofás',
        referencia: 'NAV-SOF-001',
        estado: 'alquilado'
      },
      {
        id: ID_DISPONIBLE,
        nombre: 'Silla Thonet',
        categoria: 'Sillas',
        referencia: 'NAV-SIL-002',
        estado: 'disponible'
      },
      {
        id: ID_VENDIDA,
        nombre: 'Mesa Roble',
        categoria: 'Mesas',
        referencia: 'NAV-MES-003',
        estado: 'vendido'
      }
    ]
  });
  mock.method(supabase, 'from', fake.from);
  envioAviso = mock.method(emailUtil, 'enviarAvisoDisponibilidad', async () => {});
  registroErrores = mock.method(console, 'error', () => {});
  registroWarns = mock.method(console, 'warn', () => {});
});

afterEach(() => mock.restoreAll());

describe('POST /api/alertas-disponibilidad', () => {
  test('registra un aviso nuevo para una pieza alquilada (normalizando email) y responde 201', async () => {
    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: '  Prod.Arte@Ejemplo.COM ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.match(res.body.message, /vuelva a estar disponible/i);
    assert.equal(fake.tablas.alertas_disponibilidad.length, 1);
    assert.equal(fake.tablas.alertas_disponibilidad[0].mueble_id, ID_ALQUILADA);
    assert.equal(fake.tablas.alertas_disponibilidad[0].email, 'prod.arte@ejemplo.com');
    assert.equal(fake.tablas.alertas_disponibilidad[0].notificado_en, null);
  });

  test('duplicado (23505) pendiente responde 200 idempotente', async () => {
    fake.tablas.alertas_disponibilidad.push({
      id: 'al-1',
      mueble_id: ID_ALQUILADA,
      email: 'repetido@ejemplo.com',
      notificado_en: null
    });

    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: 'REPETIDO@ejemplo.com' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.yaRegistrado, true);
    assert.equal(fake.tablas.alertas_disponibilidad.length, 1);
  });

  test('duplicado (23505) ya notificado anteriormente reactiva notificado_en a null', async () => {
    fake.tablas.alertas_disponibilidad.push({
      id: 'al-prev',
      mueble_id: ID_ALQUILADA,
      email: 'vuelve@ejemplo.com',
      notificado_en: '2026-10-01T10:00:00.000Z'
    });

    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: 'vuelve@ejemplo.com' });

    assert.equal(res.status, 200);
    assert.equal(res.body.yaRegistrado, true);
    assert.equal(fake.tablas.alertas_disponibilidad[0].notificado_en, null);
  });

  test('honeypot relleno: responde 200 sin consultar ni insertar', async () => {
    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: 'bot@spam.test', web: 'https://spam.invalid' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(fake.tablas.alertas_disponibilidad.length, 0);
  });

  test('valida mueble_id UUID y email válido (400)', async () => {
    const resUuid = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: 'no-uuid', email: 'ok@ejemplo.com' });
    assert.equal(resUuid.status, 400);
    assert.match(resUuid.body.error, /identificador/i);

    const resEmail = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: 'invalido' });
    assert.equal(resEmail.status, 400);
    assert.match(resEmail.body.error, /correo electrónico válido/i);
  });

  test('pieza inexistente responde 404', async () => {
    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_INEXISTENTE, email: 'alguien@ejemplo.com' });

    assert.equal(res.status, 404);
    assert.match(res.body.error, /no encontrada/i);
  });

  test('pieza disponible o vendida responde 400', async () => {
    const resDisp = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_DISPONIBLE, email: 'alguien@ejemplo.com' });
    assert.equal(resDisp.status, 400);
    assert.match(resDisp.body.error, /ya está disponible/i);

    const resVend = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_VENDIDA, email: 'alguien@ejemplo.com' });
    assert.equal(resVend.status, 400);
    assert.match(resVend.body.error, /ya se ha vendido/i);
  });

  test('pre-migración (42P01): avisa en log y responde 201 sin romper', async () => {
    fake.fallos['alertas_disponibilidad.insert'] = {
      code: '42P01',
      message: 'relation does not exist'
    };

    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: 'premigracion@ejemplo.com' });

    assert.equal(res.status, 201);
    assert.equal(registroWarns.mock.callCount(), 1);
  });

  test('error inesperado en BD responde 500 sin filtrar detalles', async () => {
    fake.fallos['alertas_disponibilidad.insert'] = {
      code: 'XX000',
      message: 'socket closed'
    };

    const res = await request(app)
      .post('/api/alertas-disponibilidad')
      .send({ mueble_id: ID_ALQUILADA, email: 'fallo@ejemplo.com' });

    assert.equal(res.status, 500);
    assert.doesNotMatch(res.body.error, /socket closed/);
    assert.equal(registroErrores.mock.callCount(), 1);
  });
});

describe('Notificación al pasar una pieza alquilada a disponible', () => {
  test('PUT /api/muebles/:id de alquilado -> disponible notifica pendientes y marca notificado_en', async () => {
    fake.tablas.alertas_disponibilidad.push(
      { id: 'a1', mueble_id: ID_ALQUILADA, email: 'uno@rodaje.es', notificado_en: null },
      { id: 'a2', mueble_id: ID_ALQUILADA, email: 'dos@rodaje.es', notificado_en: null },
      {
        id: 'a3',
        mueble_id: ID_ALQUILADA,
        email: 'ya-avisado@rodaje.es',
        notificado_en: '2026-10-01T10:00:00.000Z'
      }
    );

    const res = await conAdmin(request(app).put(`/api/muebles/${ID_ALQUILADA}`)).send({
      estado: 'disponible'
    });

    assert.equal(res.status, 200);
    assert.equal(envioAviso.mock.callCount(), 2);
    const enviados = envioAviso.mock.calls.map((c) => c.arguments[0].email).sort();
    assert.deepEqual(enviados, ['dos@rodaje.es', 'uno@rodaje.es']);
    assert.ok(fake.tablas.alertas_disponibilidad[0].notificado_en);
    assert.ok(fake.tablas.alertas_disponibilidad[1].notificado_en);
    assert.equal(fake.tablas.alertas_disponibilidad[2].notificado_en, '2026-10-01T10:00:00.000Z');
  });

  test('best-effort: si la tabla no existe (42P01) o el email falla, PUT sigue respondiendo 200', async () => {
    fake.fallos['alertas_disponibilidad.select'] = {
      code: '42P01',
      message: 'relation does not exist'
    };

    const res = await conAdmin(request(app).put(`/api/muebles/${ID_ALQUILADA}`)).send({
      estado: 'disponible'
    });
    assert.equal(res.status, 200);
    assert.equal(registroWarns.mock.callCount(), 1);
  });

  test('best-effort: si falla enviarAvisoDisponibilidad o el update final, no rompe PUT', async () => {
    fake.tablas.alertas_disponibilidad.push({
      id: 'a1',
      mueble_id: ID_ALQUILADA,
      email: 'uno@rodaje.es',
      notificado_en: null
    });
    envioAviso.mock.mockImplementation(async () => {
      throw new Error('Resend caído');
    });

    const res = await conAdmin(request(app).put(`/api/muebles/${ID_ALQUILADA}`)).send({
      estado: 'disponible'
    });
    assert.equal(res.status, 200);
    assert.equal(fake.tablas.alertas_disponibilidad[0].notificado_en, null);
    assert.equal(registroErrores.mock.callCount(), 1);
  });

  test('best-effort: error en select o update de alertas se registra sin fallar', async () => {
    fake.fallos['alertas_disponibilidad.select'] = { code: 'XX000', message: 'timeout' };
    const r1 = await notificarAlertasDisponibilidad({ id: ID_ALQUILADA, nombre: 'Sofá Chester' });
    assert.deepEqual(r1, { notificadas: 0 });

    delete fake.fallos['alertas_disponibilidad.select'];
    fake.tablas.alertas_disponibilidad.push({
      id: 'a1',
      mueble_id: ID_ALQUILADA,
      email: 'uno@rodaje.es',
      notificado_en: null
    });
    fake.fallos['alertas_disponibilidad.update'] = { code: 'XX000', message: 'update failed' };
    const r2 = await notificarAlertasDisponibilidad({ id: ID_ALQUILADA, nombre: 'Sofá Chester' });
    assert.deepEqual(r2, { notificadas: 1 });
    assert.equal(registroErrores.mock.callCount(), 2);

    const r3 = await notificarAlertasDisponibilidad(null);
    assert.deepEqual(r3, { notificadas: 0 });
  });

  test('si pasa de vendido a disponible no notifica alertas de alquiler', async () => {
    fake.tablas.alertas_disponibilidad.push({
      id: 'a-vendida',
      mueble_id: ID_VENDIDA,
      email: 'alguien@rodaje.es',
      notificado_en: null
    });

    const res = await conAdmin(request(app).put(`/api/muebles/${ID_VENDIDA}`)).send({
      estado: 'disponible'
    });
    assert.equal(res.status, 200);
    assert.equal(envioAviso.mock.callCount(), 0);
  });

  test('enviarAvisoDisponibilidad funciona en modo simulación (sin RESEND_API_KEY)', async () => {
    mock.restoreAll();
    const logs = mock.method(console, 'log', () => {});
    await emailUtil.enviarAvisoDisponibilidad({
      email: 'rodaje@ejemplo.com',
      mueble: { id: ID_ALQUILADA, nombre: 'Sofá Chester', referencia: 'NAV-SOF-001' }
    });
    assert.ok(logs.mock.callCount() >= 1);
  });
});
