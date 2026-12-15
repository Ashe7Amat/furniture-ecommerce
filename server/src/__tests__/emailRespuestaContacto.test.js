// La respuesta a un mensaje de contacto escrita en el panel (utils/email.js, enviarRespuestaContacto):
// a quién va, a quién contesta el cliente, la copia oculta para el equipo, el asunto, el mensaje citado
// y el escape de lo que escribe cada uno.
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');

process.env.RESEND_API_KEY = 're_clave_de_prueba';
process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.RESEND_FROM = 'Nave 5 Test <avisos@example.com>';

const { Resend } = require('resend');
const email = require('../utils/email');
const { BRAND } = require('../config/brand.config');

const clasePeticiones = Object.getPrototypeOf(new Resend('re_clave_de_prueba').emails);

const RESPUESTA = {
  nombre: 'Mercedes',
  email: 'mercedes@example.com',
  texto: 'Hola, sí: la tarima sigue disponible.\nPuedes venir a verla el jueves.',
  mensajeOriginal: 'Hola, me interesa la tarima.\n¿Sigue disponible?',
  fechaOriginal: '2026-12-14T03:03:00Z'
};

let enviar;
const variables = ['CONTACT_EMAILS', 'RESPUESTAS_REPLY_TO'];
const originales = Object.fromEntries(variables.map((v) => [v, process.env[v]]));
beforeEach(() => {
  for (const v of variables) delete process.env[v];
  enviar = mock.method(clasePeticiones, 'send', async () => ({
    data: { id: 'email_1' },
    error: null
  }));
  mock.method(console, 'log', () => {});
  mock.method(console, 'error', () => {});
});
afterEach(() => {
  mock.restoreAll();
  for (const v of variables) {
    if (originales[v] === undefined) delete process.env[v];
    else process.env[v] = originales[v];
  }
});
const enviado = () => enviar.mock.calls[0].arguments[0];

describe('enviarRespuestaContacto', () => {
  test('va al cliente, desde el remitente de siempre, con el asunto «Re: tu mensaje a …»', async () => {
    assert.equal(await email.enviarRespuestaContacto(RESPUESTA), true);
    assert.deepEqual(enviado().to, ['mercedes@example.com']);
    assert.equal(enviado().from, 'Nave 5 Test <avisos@example.com>');
    assert.equal(enviado().subject, `Re: tu mensaje a ${BRAND.nombre}`);
  });

  test('sin variables: copia oculta al ADMIN_EMAIL y SIN replyTo (el cliente contesta al remitente, nunca a un correo personal)', async () => {
    await email.enviarRespuestaContacto(RESPUESTA);
    assert.deepEqual(enviado().bcc, ['admin@example.com']);
    assert.equal('replyTo' in enviado(), false);
  });

  test('con CONTACT_EMAILS, la copia oculta va a esas direcciones, y sigue sin replyTo', async () => {
    process.env.CONTACT_EMAILS = 'a@x.com, b@x.com';
    await email.enviarRespuestaContacto(RESPUESTA);
    assert.deepEqual(enviado().bcc, ['a@x.com', 'b@x.com']);
    assert.equal('replyTo' in enviado(), false);
  });

  test('con RESPUESTAS_REPLY_TO (admite espacios y comas de sobra), el cliente contesta ahí', async () => {
    process.env.CONTACT_EMAILS = 'a@x.com';
    process.env.RESPUESTAS_REPLY_TO = ' hola@x.com , ,';
    await email.enviarRespuestaContacto(RESPUESTA);
    assert.deepEqual(enviado().replyTo, ['hola@x.com']);
    assert.deepEqual(enviado().bcc, ['a@x.com']);
  });

  test('RESPUESTAS_REPLY_TO solo con comas y espacios cuenta como no puesta', async () => {
    process.env.RESPUESTAS_REPLY_TO = ' , ';
    await email.enviarRespuestaContacto(RESPUESTA);
    assert.equal('replyTo' in enviado(), false);
  });

  test('el ADMIN_EMAIL no sale en nada que vea el cliente (ni en el texto ni en el HTML)', async () => {
    await email.enviarRespuestaContacto(RESPUESTA);
    assert.ok(!enviado().text.includes('admin@example.com'));
    assert.ok(!enviado().html.includes('admin@example.com'));
  });

  test('el texto lleva el saludo, la respuesta y el mensaje del cliente citado con su fecha en hora de Madrid', async () => {
    await email.enviarRespuestaContacto(RESPUESTA);
    const { text, html } = enviado();
    assert.match(
      text,
      /^Hola, Mercedes\n\nHola, sí: la tarima sigue disponible\.\nPuedes venir a verla el jueves\./
    );
    assert.match(
      text,
      /Tu mensaje del 14\/12\/26, 4:03:\n> Hola, me interesa la tarima\.\n> ¿Sigue disponible\?/
    );
    assert.match(text, /Para contestar, responde a este email\./);
    assert.match(html, /Hola, Mercedes/);
    assert.match(html, /Tu mensaje del 14\/12\/26, 4:03/);
    assert.match(html, /la tarima sigue disponible/);
  });

  test('escapa en el HTML lo que escriben el cliente y el administrador', async () => {
    await email.enviarRespuestaContacto({
      ...RESPUESTA,
      nombre: '<b>Mercedes</b>',
      texto: '<script>alert(1)</script>',
      mensajeOriginal: '<img src=x onerror=alert(2)>'
    });
    const { html } = enviado();
    assert.ok(!html.includes('<script>'));
    assert.ok(!html.includes('<img src=x'));
    assert.ok(!html.includes('<b>Mercedes</b>'));
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  });

  test('si Resend devuelve un error, devuelve false', async () => {
    enviar.mock.mockImplementation(async () => ({ data: null, error: { message: 'rechazado' } }));
    assert.equal(await email.enviarRespuestaContacto(RESPUESTA), false);
  });

  test('si Resend lanza, devuelve false sin lanzar', async () => {
    enviar.mock.mockImplementation(async () => {
      throw new Error('red caída');
    });
    assert.equal(await email.enviarRespuestaContacto(RESPUESTA), false);
  });
});
