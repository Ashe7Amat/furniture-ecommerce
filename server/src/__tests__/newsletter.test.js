const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
require('./helpers/testEnv');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-prueba-para-newsletter';

const { Resend } = require('resend');
const supabase = require('../data/supabase');
const email = require('../utils/email');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');
const { BRAND } = require('../config/brand.config');
const { BOM } = require('../utils/csv');
const {
  SecretoNoConfigurado,
  crearTokenBajaNewsletter,
  verificarTokenBajaNewsletter
} = require('../utils/newsletterToken');

const tokenAdmin = jwt.sign(
  { email: 'admin@test.com', nombre: 'Admin', rol: 'admin' },
  process.env.JWT_SECRET
);
const tokenCliente = jwt.sign(
  { email: 'cliente@test.com', nombre: 'Cliente', rol: 'cliente' },
  process.env.JWT_SECRET
);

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

describe('utils/newsletterToken y enlace de baja en email', () => {
  test('firma y verifica el email normalizado y rechaza tokens alterados o malformados', () => {
    const token = crearTokenBajaNewsletter('  Cliente@Test.COM  ');
    assert.deepEqual(verificarTokenBajaNewsletter(token), { email: 'cliente@test.com' });

    assert.equal(verificarTokenBajaNewsletter(''), null);
    assert.equal(verificarTokenBajaNewsletter('sin-punto'), null);
    assert.equal(verificarTokenBajaNewsletter('.firma'), null);
    assert.equal(verificarTokenBajaNewsletter(`${token}x`), null);
    assert.throws(() => crearTokenBajaNewsletter('invalido'), /Email no válido/);

    const payloadSinArroba = Buffer.from('sin-arroba', 'utf8').toString('base64url');
    const crypto = require('crypto');
    const firma = crypto
      .createHmac('sha256', process.env.EMAIL_TOKEN_HASH_SECRET)
      .update(payloadSinArroba)
      .digest('base64url');
    assert.equal(verificarTokenBajaNewsletter(`${payloadSinArroba}.${firma}`), null);
  });

  test('soporta rotación de secreto mediante variable _PREVIOUS y falla si no hay secretos', () => {
    const originales = {
      nl: process.env.NEWSLETTER_TOKEN_SECRET,
      nlPrev: process.env.NEWSLETTER_TOKEN_SECRET_PREVIOUS,
      em: process.env.EMAIL_TOKEN_HASH_SECRET,
      ref: process.env.REFRESH_TOKEN_HASH_SECRET,
      jwt: process.env.JWT_SECRET
    };
    try {
      process.env.NEWSLETTER_TOKEN_SECRET = 'secreto-anterior';
      const tokenViejo = crearTokenBajaNewsletter('rotacion@test.com');

      process.env.NEWSLETTER_TOKEN_SECRET = 'secreto-nuevo';
      process.env.NEWSLETTER_TOKEN_SECRET_PREVIOUS = 'secreto-anterior';
      assert.deepEqual(verificarTokenBajaNewsletter(tokenViejo), { email: 'rotacion@test.com' });

      delete process.env.NEWSLETTER_TOKEN_SECRET;
      delete process.env.NEWSLETTER_TOKEN_SECRET_PREVIOUS;
      delete process.env.EMAIL_TOKEN_HASH_SECRET;
      delete process.env.REFRESH_TOKEN_HASH_SECRET;
      delete process.env.JWT_SECRET;
      assert.throws(() => crearTokenBajaNewsletter('a@b.com'), SecretoNoConfigurado);
    } finally {
      if (originales.nl === undefined) delete process.env.NEWSLETTER_TOKEN_SECRET;
      else process.env.NEWSLETTER_TOKEN_SECRET = originales.nl;
      if (originales.nlPrev === undefined) delete process.env.NEWSLETTER_TOKEN_SECRET_PREVIOUS;
      else process.env.NEWSLETTER_TOKEN_SECRET_PREVIOUS = originales.nlPrev;
      process.env.EMAIL_TOKEN_HASH_SECRET = originales.em;
      process.env.REFRESH_TOKEN_HASH_SECRET = originales.ref;
      process.env.JWT_SECRET = originales.jwt;
    }
  });

  test('enviarBienvenidaNewsletter incluye enlace firmado de baja con WEB_PUBLICA y MARCA', async () => {
    mock.restoreAll();
    process.env.RESEND_API_KEY = 're_test_nl';
    let htmlEnviado = '';
    const sendMock = mock.method(
      Object.getPrototypeOf(new Resend('re_test_nl').emails),
      'send',
      async (payload) => {
        htmlEnviado = payload.html;
        return { data: { id: 'nl_1' }, error: null };
      }
    );
    mock.method(console, 'log', () => {});
    // Recargar email.js para que tome RESEND_API_KEY si estaba en simulación
    delete require.cache[require.resolve('../utils/email')];
    const emailConResend = require('../utils/email');

    await emailConResend.enviarBienvenidaNewsletter({ email: 'baja@example.com' });

    assert.equal(sendMock.mock.callCount(), 1);
    const match = htmlEnviado.match(
      new RegExp(
        `https://${BRAND.dominio.replace(/\./g, '\\.')}/api/newsletter/baja\\?token=([^"&]+)`
      )
    );
    assert.ok(match, 'el correo debe incluir el enlace firmado de baja');
    const token = decodeURIComponent(match[1]);
    assert.deepEqual(verificarTokenBajaNewsletter(token), { email: 'baja@example.com' });
    assert.ok(htmlEnviado.includes(`Darme de baja de la newsletter de ${BRAND.nombre}`));
    delete process.env.RESEND_API_KEY;
    delete require.cache[require.resolve('../utils/email')];
  });
});

describe('GET y POST /api/newsletter/baja', () => {
  test('POST /api/newsletter/baja con token válido elimina la suscripción y responde 200 JSON', async () => {
    fake = crearFakeSupabase({
      newsletter_suscriptores: [
        { id: 'n-1', email: 'ana@example.com', created_at: '2026-12-01T10:00:00Z' }
      ]
    });
    mock.method(supabase, 'from', fake.from);
    const token = crearTokenBajaNewsletter('ana@example.com');

    const res = await request(app).post('/api/newsletter/baja').send({ token });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(fake.tablas.newsletter_suscriptores.length, 0);
  });

  test('GET /api/newsletter/baja desde navegador (Accept text/html) devuelve HTML limpio', async () => {
    fake = crearFakeSupabase({
      newsletter_suscriptores: [{ id: 'n-1', email: 'ana@example.com' }]
    });
    mock.method(supabase, 'from', fake.from);
    const token = crearTokenBajaNewsletter('ana@example.com');

    const res = await request(app)
      .get(`/api/newsletter/baja?token=${encodeURIComponent(token)}`)
      .set('Accept', 'text/html');

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/html/);
    assert.match(res.text, /Suscripción cancelada/);
    assert.ok(res.text.includes(BRAND.nombre));
    assert.equal(fake.tablas.newsletter_suscriptores.length, 0);
  });

  test('token inválido responde 400 en JSON o HTML según Accept', async () => {
    const resJson = await request(app)
      .post('/api/newsletter/baja')
      .send({ token: 'invalido.firma' });
    assert.equal(resJson.status, 400);
    assert.match(resJson.body.error, /no es válido/);

    const resHtml = await request(app)
      .get('/api/newsletter/baja?token=invalido.firma')
      .set('Accept', 'text/html');
    assert.equal(resHtml.status, 400);
    assert.match(resHtml.text, /Enlace no válido/);
  });

  test('sin secreto configurado responde 503; con 42P01 responde 200; con error BD responde 500', async () => {
    const token = crearTokenBajaNewsletter('ana@example.com');
    const em = process.env.EMAIL_TOKEN_HASH_SECRET;
    const ref = process.env.REFRESH_TOKEN_HASH_SECRET;
    const jwtSec = process.env.JWT_SECRET;
    try {
      delete process.env.EMAIL_TOKEN_HASH_SECRET;
      delete process.env.REFRESH_TOKEN_HASH_SECRET;
      delete process.env.JWT_SECRET;
      const res503 = await request(app).get(
        `/api/newsletter/baja?token=${encodeURIComponent(token)}`
      );
      assert.equal(res503.status, 503);
    } finally {
      process.env.EMAIL_TOKEN_HASH_SECRET = em;
      process.env.REFRESH_TOKEN_HASH_SECRET = ref;
      process.env.JWT_SECRET = jwtSec;
    }

    fake.fallos['newsletter_suscriptores.delete'] = { code: '42P01', message: 'missing table' };
    const res42p01 = await request(app).post('/api/newsletter/baja').send({ token });
    assert.equal(res42p01.status, 200);

    fake.fallos['newsletter_suscriptores.delete'] = { code: 'XX000', message: 'db down' };
    const res500 = await request(app).post('/api/newsletter/baja').send({ token });
    assert.equal(res500.status, 500);
  });
});

describe('GET /api/admin/newsletter y /api/admin/newsletter/csv', () => {
  const SUSCRIPTORES = [
    { id: 'n-1', email: 'ana@example.com', created_at: '2026-12-01T10:00:00Z' },
    { id: 'n-2', email: '=HYPERLINK("http://malo")@test.com', created_at: '2026-12-02T10:00:00Z' }
  ];

  test('requieren sesión admin (401 sin token, 403 con cliente)', async () => {
    assert.equal((await request(app).get('/api/admin/newsletter')).status, 401);
    assert.equal(
      (
        await request(app)
          .get('/api/admin/newsletter')
          .set('Authorization', `Bearer ${tokenCliente}`)
      ).status,
      403
    );
    assert.equal((await request(app).get('/api/admin/newsletter/csv')).status, 401);
    assert.equal(
      (
        await request(app)
          .get('/api/admin/newsletter/csv')
          .set('Authorization', `Bearer ${tokenCliente}`)
      ).status,
      403
    );
  });

  test('GET /api/admin/newsletter devuelve total y suscriptores ordenados, o vacío si 42P01', async () => {
    fake = crearFakeSupabase({ newsletter_suscriptores: SUSCRIPTORES });
    mock.method(supabase, 'from', fake.from);

    const res = await request(app)
      .get('/api/admin/newsletter')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.total, 2);
    assert.equal(res.body.suscriptores[0].email, '=HYPERLINK("http://malo")@test.com');
    assert.equal(res.headers['cache-control'], 'private, no-store');

    fake.fallos['newsletter_suscriptores.select'] = { code: '42P01', message: 'missing' };
    const resPendiente = await request(app)
      .get('/api/admin/newsletter')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    assert.equal(resPendiente.status, 200);
    assert.deepEqual(resPendiente.body, { total: 0, suscriptores: [] });

    fake.fallos['newsletter_suscriptores.select'] = { code: 'XX000', message: 'boom' };
    const res500 = await request(app)
      .get('/api/admin/newsletter')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    assert.equal(res500.status, 500);
  });

  test('GET /api/admin/newsletter/csv exporta CSV con BOM, protección de fórmulas y cabeceras', async () => {
    fake = crearFakeSupabase({ newsletter_suscriptores: SUSCRIPTORES });
    mock.method(supabase, 'from', fake.from);

    const res = await request(app)
      .get('/api/admin/newsletter/csv')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .buffer(true)
      .parse((respuesta, fin) => {
        let texto = '';
        respuesta.setEncoding('utf8');
        respuesta.on('data', (trozo) => (texto += trozo));
        respuesta.on('end', () => fin(null, texto));
      });

    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'text/csv; charset=utf-8');
    assert.match(
      res.headers['content-disposition'],
      new RegExp(
        `^attachment; filename="newsletter-${BRAND.idInterno}-\\d{4}-\\d{2}-\\d{2}\\.csv"$`
      )
    );
    assert.ok(res.body.startsWith(BOM));
    assert.match(res.body, /'=HYPERLINK/);
    assert.match(res.body, /ana@example\.com/);

    fake.fallos['newsletter_suscriptores.select'] = { code: '42P01', message: 'missing' };
    const resPendiente = await request(app)
      .get('/api/admin/newsletter/csv')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    assert.equal(resPendiente.status, 200);

    fake.fallos['newsletter_suscriptores.select'] = { code: 'XX000', message: 'boom' };
    const res500 = await request(app)
      .get('/api/admin/newsletter/csv')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    assert.equal(res500.status, 500);
  });
});
