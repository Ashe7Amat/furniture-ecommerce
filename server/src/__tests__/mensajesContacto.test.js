// Panel "Mensajes" (pendiente de la migración mensajes_contacto): el formulario de contacto guarda
// cada mensaje antes de mandar el correo, y el panel los lista y los marca como leídos.
// El limitador del formulario (5 por IP cada 15 minutos) es un contador de este proceso: este
// archivo hace 4 envíos como mucho.
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
require('./helpers/testEnv');

process.env.JWT_SECRET = 'secreto-de-prueba-para-este-archivo';

const supabase = require('../data/supabase');
const email = require('../utils/email');
const app = require('../index');
const { crearFakeSupabase } = require('./helpers/fakeSupabase');
const { MAX_MENSAJES } = require('../controllers/mensajesController');

const tokenAdmin = jwt.sign(
  { email: 'admin@test.com', nombre: 'Admin', rol: 'admin' },
  process.env.JWT_SECRET
);
const tokenCliente = jwt.sign(
  { email: 'cliente@test.com', nombre: 'Cliente', rol: 'cliente' },
  process.env.JWT_SECRET
);
const conAdmin = (peticion) => peticion.set('Authorization', `Bearer ${tokenAdmin}`);

const ID_1 = '11111111-1111-4111-8111-111111111111';
const ID_2 = '22222222-2222-4222-8222-222222222222';
const MENSAJES = [
  {
    id: ID_1,
    nombre: 'Ana',
    email: 'ana@example.com',
    mensaje: 'Primero',
    leido: true,
    created_at: '2026-10-01T10:00:00Z'
  },
  {
    id: ID_2,
    nombre: 'Luis',
    email: 'luis@example.com',
    mensaje: 'Segundo',
    leido: false,
    created_at: '2026-10-03T10:00:00Z'
  }
];
const MENSAJE_VALIDO = {
  nombre: '  Lucía  ',
  email: 'lucia@example.com',
  mensaje: 'Quería preguntar por el aparador de roble.'
};

let fake;
let registroErrores;
beforeEach(() => {
  fake = crearFakeSupabase({ mensajes_contacto: MENSAJES.map((m) => ({ ...m })) });
  mock.method(supabase, 'from', fake.from);
  registroErrores = mock.method(console, 'error', () => {});
});
afterEach(() => mock.restoreAll());

describe('POST /api/contacto guarda el mensaje', () => {
  test('lo guarda (recortado) ANTES de mandar el correo, y responde 200', async () => {
    const orden = [];
    const enviar = mock.method(email, 'enviarMensajeContacto', async () => {
      orden.push(
        fake.tablas.mensajes_contacto.length === 3 ? 'correo después de guardar' : 'correo antes'
      );
      return true;
    });

    const res = await request(app).post('/api/contacto').send(MENSAJE_VALIDO);

    assert.equal(res.status, 200);
    assert.deepEqual(orden, ['correo después de guardar']);
    const guardado = fake.escrituras.find((e) => e.tabla === 'mensajes_contacto');
    assert.deepEqual(guardado.enviado, {
      nombre: 'Lucía',
      email: 'lucia@example.com',
      mensaje: 'Quería preguntar por el aparador de roble.'
    });
    assert.equal(enviar.mock.callCount(), 1);
  });

  test('si el correo falla pero el mensaje se guardó, responde 200: no se pierde', async () => {
    mock.method(email, 'enviarMensajeContacto', async () => false);

    const res = await request(app).post('/api/contacto').send(MENSAJE_VALIDO);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { success: true });
    assert.equal(fake.tablas.mensajes_contacto.length, 3);
  });

  test('si no se puede guardar (p. ej. sin la tabla), se apunta sin datos personales y sigue con el correo', async () => {
    fake.fallos['mensajes_contacto.insert'] = {
      code: '42P01',
      message: 'relation "public.mensajes_contacto" does not exist'
    };
    const enviar = mock.method(email, 'enviarMensajeContacto', async () => true);

    const res = await request(app).post('/api/contacto').send(MENSAJE_VALIDO);

    assert.equal(res.status, 200);
    assert.equal(enviar.mock.callCount(), 1);
    const log = JSON.stringify(registroErrores.mock.calls.map((c) => c.arguments));
    assert.match(log, /No se pudo guardar el mensaje de contacto/);
    assert.doesNotMatch(log, /Lucía|lucia@example\.com|aparador/);
  });

  test('el honeypot no guarda nada', async () => {
    const res = await request(app)
      .post('/api/contacto')
      .send({ ...MENSAJE_VALIDO, web: 'http://spam.test' });
    assert.equal(res.status, 200);
    assert.equal(fake.escrituras.length, 0);
  });
});

describe('GET /api/admin/mensajes', () => {
  test('sin sesión, 401; con sesión de cliente, 403', async () => {
    assert.equal((await request(app).get('/api/admin/mensajes')).status, 401);
    assert.equal(
      (await request(app).get('/api/admin/mensajes').set('Authorization', `Bearer ${tokenCliente}`))
        .status,
      403
    );
  });

  test('los lista del más reciente al más antiguo, sin caché', async () => {
    const res = await conAdmin(request(app).get('/api/admin/mensajes'));
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.map((m) => m.id),
      [ID_2, ID_1]
    );
    assert.deepEqual(Object.keys(res.body[0]).sort(), [
      'created_at',
      'email',
      'id',
      'leido',
      'mensaje',
      'nombre',
      'respuestas'
    ]);
    assert.deepEqual(res.body[0].respuestas, []);
    assert.equal(res.headers['cache-control'], 'private, no-store');
  });

  test(`devuelve como mucho ${MAX_MENSAJES}`, async () => {
    fake.tablas.mensajes_contacto.length = 0;
    for (let i = 0; i < MAX_MENSAJES + 3; i++) {
      fake.tablas.mensajes_contacto.push({
        id: `m-${i}`,
        nombre: 'X',
        email: 'x@example.com',
        mensaje: 'Hola',
        leido: false,
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString()
      });
    }
    const res = await conAdmin(request(app).get('/api/admin/mensajes'));
    assert.equal(res.body.length, MAX_MENSAJES);
  });

  test('un error de la base de datos (p. ej. sin la tabla) da 500 con mensaje genérico', async () => {
    fake.fallos['mensajes_contacto.select'] = { message: 'relation does not exist' };
    const res = await conAdmin(request(app).get('/api/admin/mensajes'));
    assert.equal(res.status, 500);
    assert.equal(res.body.error, 'Error al obtener los mensajes.');
  });
});

describe('PATCH /api/admin/mensajes/:id/leido', () => {
  test('lo marca como leído y devuelve el mensaje', async () => {
    const res = await conAdmin(request(app).patch(`/api/admin/mensajes/${ID_2}/leido`));
    assert.equal(res.status, 200);
    assert.equal(res.body.id, ID_2);
    assert.equal(res.body.leido, true);
    assert.equal(fake.tablas.mensajes_contacto.find((m) => m.id === ID_2).leido, true);
  });

  test('con { leido: false }, lo vuelve a dejar como no leído', async () => {
    const res = await conAdmin(request(app).patch(`/api/admin/mensajes/${ID_1}/leido`)).send({
      leido: false
    });
    assert.equal(res.status, 200);
    assert.equal(fake.tablas.mensajes_contacto.find((m) => m.id === ID_1).leido, false);
  });

  test('sin sesión de administrador no toca nada', async () => {
    assert.equal((await request(app).patch(`/api/admin/mensajes/${ID_2}/leido`)).status, 401);
    assert.equal(fake.escrituras.length, 0);
  });

  test('un id que no es un UUID: 400 sin consultar nada', async () => {
    const res = await conAdmin(request(app).patch('/api/admin/mensajes/abc/leido'));
    assert.equal(res.status, 400);
    assert.equal(fake.escrituras.length, 0);
  });

  test('un mensaje que no existe: 404', async () => {
    const res = await conAdmin(
      request(app).patch('/api/admin/mensajes/33333333-3333-4333-8333-333333333333/leido')
    );
    assert.equal(res.status, 404);
  });

  test('un error de la base de datos da 500 con mensaje genérico', async () => {
    fake.fallos['mensajes_contacto.update'] = { message: 'caído' };
    const res = await conAdmin(request(app).patch(`/api/admin/mensajes/${ID_2}/leido`));
    assert.equal(res.status, 500);
    assert.equal(res.body.error, 'Error al actualizar el mensaje.');
  });
});

const RESPUESTAS = [
  {
    id: 'r2',
    mensaje_id: ID_1,
    texto: 'Segunda respuesta',
    enviado_por: 'admin@test.com',
    created_at: '2026-10-02T12:00:00Z'
  },
  {
    id: 'r1',
    mensaje_id: ID_1,
    texto: 'Primera respuesta',
    enviado_por: 'admin@test.com',
    created_at: '2026-10-02T09:00:00Z'
  }
];

describe('GET /api/admin/mensajes con respuestas', () => {
  test('cada mensaje lleva sus respuestas, de la más antigua a la más nueva', async () => {
    fake.tablas.mensajes_respuestas.push(...RESPUESTAS.map((r) => ({ ...r })));
    const res = await conAdmin(request(app).get('/api/admin/mensajes'));
    assert.equal(res.status, 200);
    const [luis, ana] = res.body;
    assert.deepEqual(luis.respuestas, []);
    assert.deepEqual(
      ana.respuestas.map((r) => r.texto),
      ['Primera respuesta', 'Segunda respuesta']
    );
    assert.deepEqual(Object.keys(ana.respuestas[0]).sort(), [
      'created_at',
      'enviado_por',
      'id',
      'mensaje_id',
      'texto'
    ]);
  });

  test('si no se pueden leer las respuestas (p. ej. sin la tabla), la lista sale igual, sin ellas', async () => {
    fake.fallos['mensajes_respuestas.select'] = {
      code: '42P01',
      message: 'relation does not exist'
    };
    const res = await conAdmin(request(app).get('/api/admin/mensajes'));
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
    assert.ok(res.body.every((m) => Array.isArray(m.respuestas) && m.respuestas.length === 0));
    const log = JSON.stringify(registroErrores.mock.calls.map((c) => c.arguments));
    assert.match(log, /No se pudieron leer las respuestas/);
  });
});

describe('POST /api/admin/mensajes/:id/respuestas', () => {
  const responder = (id, cuerpo) =>
    conAdmin(request(app).post(`/api/admin/mensajes/${id}/respuestas`)).send(cuerpo);

  test('guarda la respuesta, manda el email al cliente con su mensaje citado y marca el mensaje como leído', async () => {
    const orden = [];
    const enviar = mock.method(email, 'enviarRespuestaContacto', async () => {
      orden.push(
        fake.tablas.mensajes_respuestas.length === 1 ? 'email después de guardar' : 'email antes'
      );
      return true;
    });

    const res = await responder(ID_2, { texto: '  Sí, sigue disponible.  ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.texto, 'Sí, sigue disponible.');
    assert.equal(res.body.mensaje_id, ID_2);
    assert.equal(res.body.enviado_por, 'admin@test.com');
    assert.deepEqual(orden, ['email después de guardar']);
    assert.deepEqual(enviar.mock.calls[0].arguments[0], {
      nombre: 'Luis',
      email: 'luis@example.com',
      texto: 'Sí, sigue disponible.',
      mensajeOriginal: 'Segundo',
      fechaOriginal: '2026-10-03T10:00:00Z'
    });
    assert.equal(fake.tablas.mensajes_contacto.find((m) => m.id === ID_2).leido, true);
  });

  test('a un mensaje ya leído no lo vuelve a escribir', async () => {
    mock.method(email, 'enviarRespuestaContacto', async () => true);
    const res = await responder(ID_1, { texto: 'Gracias' });
    assert.equal(res.status, 201);
    assert.equal(fake.escrituras.filter((e) => e.tabla === 'mensajes_contacto').length, 0);
  });

  test('si el email falla, borra la respuesta guardada y responde 502', async () => {
    mock.method(email, 'enviarRespuestaContacto', async () => false);
    const res = await responder(ID_2, { texto: 'Hola' });
    assert.equal(res.status, 502);
    assert.equal(
      res.body.error,
      'No se pudo enviar el email. La respuesta no se ha guardado: inténtalo de nuevo.'
    );
    assert.equal(fake.tablas.mensajes_respuestas.length, 0);
    assert.equal(fake.tablas.mensajes_contacto.find((m) => m.id === ID_2).leido, false);
  });

  test('si además no se puede borrar, lo apunta en el log y sigue respondiendo 502', async () => {
    mock.method(email, 'enviarRespuestaContacto', async () => false);
    fake.fallos['mensajes_respuestas.delete'] = { message: 'caído' };
    const res = await responder(ID_2, { texto: 'Hola' });
    assert.equal(res.status, 502);
    const log = JSON.stringify(registroErrores.mock.calls.map((c) => c.arguments));
    assert.match(log, /No se pudo borrar la respuesta que no se envió/);
  });

  test('sin la tabla de respuestas: 503 y no se manda ningún email', async () => {
    const enviar = mock.method(email, 'enviarRespuestaContacto', async () => true);
    fake.fallos['mensajes_respuestas.insert'] = {
      code: '42P01',
      message: 'relation does not exist'
    };
    const res = await responder(ID_2, { texto: 'Hola' });
    assert.equal(res.status, 503);
    assert.equal(
      res.body.error,
      'Responder desde el panel todavía no está activado. Contesta desde tu correo.'
    );
    assert.equal(enviar.mock.callCount(), 0);
  });

  test('otro error al guardar: 500 genérico y sin email', async () => {
    const enviar = mock.method(email, 'enviarRespuestaContacto', async () => true);
    fake.fallos['mensajes_respuestas.insert'] = { code: 'XX000', message: 'caído' };
    const res = await responder(ID_2, { texto: 'Hola' });
    assert.equal(res.status, 500);
    assert.equal(res.body.error, 'No se pudo enviar la respuesta.');
    assert.equal(enviar.mock.callCount(), 0);
  });

  test('si falla marcar como leído, la respuesta ya ha salido: 201 y queda en el log', async () => {
    mock.method(email, 'enviarRespuestaContacto', async () => true);
    fake.fallos['mensajes_contacto.update'] = { message: 'caído' };
    const res = await responder(ID_2, { texto: 'Hola' });
    assert.equal(res.status, 201);
    const log = JSON.stringify(registroErrores.mock.calls.map((c) => c.arguments));
    assert.match(log, /No se pudo marcar como leído el mensaje respondido/);
  });

  test('un error al leer el mensaje: 500 genérico', async () => {
    fake.fallos['mensajes_contacto.select'] = { message: 'caído' };
    const res = await responder(ID_2, { texto: 'Hola' });
    assert.equal(res.status, 500);
  });

  test('sin texto, o con más de 5000 caracteres: 400 sin tocar nada', async () => {
    const enviar = mock.method(email, 'enviarRespuestaContacto', async () => true);
    const vacio = await responder(ID_2, { texto: '   ' });
    assert.equal(vacio.status, 400);
    assert.match(JSON.stringify(vacio.body), /Escribe la respuesta\./);
    const largo = await responder(ID_2, { texto: 'a'.repeat(5001) });
    assert.equal(largo.status, 400);
    assert.match(JSON.stringify(largo.body), /máximo 5000 caracteres/);
    assert.equal(enviar.mock.callCount(), 0);
    assert.equal(fake.escrituras.length, 0);
  });

  test('un id que no es un UUID: 400; un mensaje que no existe: 404', async () => {
    const enviar = mock.method(email, 'enviarRespuestaContacto', async () => true);
    assert.equal((await responder('abc', { texto: 'Hola' })).status, 400);
    assert.equal(
      (await responder('33333333-3333-4333-8333-333333333333', { texto: 'Hola' })).status,
      404
    );
    assert.equal(enviar.mock.callCount(), 0);
  });

  test('sin sesión, 401; con sesión de cliente, 403', async () => {
    const ruta = `/api/admin/mensajes/${ID_2}/respuestas`;
    assert.equal((await request(app).post(ruta).send({ texto: 'Hola' })).status, 401);
    assert.equal(
      (
        await request(app)
          .post(ruta)
          .set('Authorization', `Bearer ${tokenCliente}`)
          .send({ texto: 'Hola' })
      ).status,
      403
    );
    assert.equal(fake.escrituras.length, 0);
  });
});
