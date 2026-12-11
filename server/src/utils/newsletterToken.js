// Tokens firmados (HMAC-SHA256) para los enlaces de baja RGPD de la newsletter.
// No guardan estado en base de datos y solo sirven para cancelar la suscripción del email firmado.
const crypto = require('crypto');

class SecretoNoConfigurado extends Error {
  constructor() {
    super('Falta configurar un secreto para los tokens de baja de la newsletter.');
    this.name = 'SecretoNoConfigurado';
  }
}

const secreto = () => {
  const valor =
    process.env.NEWSLETTER_TOKEN_SECRET ||
    process.env.EMAIL_TOKEN_HASH_SECRET ||
    process.env.REFRESH_TOKEN_HASH_SECRET ||
    process.env.JWT_SECRET;
  if (!valor) throw new SecretoNoConfigurado();
  return valor;
};

const secretoFallback = () =>
  process.env.NEWSLETTER_TOKEN_SECRET_PREVIOUS ||
  process.env.EMAIL_TOKEN_HASH_SECRET_PREVIOUS ||
  process.env.REFRESH_TOKEN_HASH_SECRET_PREVIOUS ||
  process.env.JWT_SECRET_PREVIOUS;

const firmar = (payloadB64, clave) =>
  crypto.createHmac('sha256', clave).update(payloadB64).digest('base64url');

const coincideFirma = (firma, esperada) => {
  const a = Buffer.from(firma, 'utf8');
  const b = Buffer.from(esperada, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const crearTokenBajaNewsletter = (email) => {
  const normalizado = String(email || '')
    .trim()
    .toLowerCase();
  if (!normalizado || !normalizado.includes('@')) {
    throw new Error('Email no válido para generar token de baja.');
  }
  const payloadB64 = Buffer.from(normalizado, 'utf8').toString('base64url');
  return `${payloadB64}.${firmar(payloadB64, secreto())}`;
};

const verificarTokenBajaNewsletter = (token) => {
  if (typeof token !== 'string' || !token) return null;
  const partes = token.split('.');
  if (partes.length !== 2) return null;
  const [payloadB64, firma] = partes;
  if (!payloadB64 || !firma) return null;

  const clavePrincipal = secreto();
  let valido = coincideFirma(firma, firmar(payloadB64, clavePrincipal));
  if (!valido) {
    const fallback = secretoFallback();
    if (fallback) valido = coincideFirma(firma, firmar(payloadB64, fallback));
  }
  if (!valido) return null;

  const email = Buffer.from(payloadB64, 'base64url').toString('utf8').trim().toLowerCase();
  if (!email || !email.includes('@') || /\s/.test(email)) return null;
  return { email };
};

module.exports = {
  SecretoNoConfigurado,
  crearTokenBajaNewsletter,
  verificarTokenBajaNewsletter
};
