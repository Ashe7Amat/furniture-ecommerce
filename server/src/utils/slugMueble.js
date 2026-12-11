const UUID_FINAL_RE = /(?:^|-)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const slugify = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');

const segmentoMueble = (muebleOrId, nombreOpcional) => {
  const esObjeto = muebleOrId !== null && typeof muebleOrId === 'object';
  const rawId = esObjeto ? muebleOrId.id : muebleOrId;
  if (rawId === null || rawId === undefined || rawId === '') return '';
  const idCodificado = encodeURIComponent(String(rawId));
  const nombre = esObjeto ? (muebleOrId.nombre ?? nombreOpcional) : nombreOpcional;
  const slug = slugify(nombre);
  return slug ? `${slug}-${idCodificado}` : idCodificado;
};

const rutaMueble = (muebleOrId, nombreOpcional) =>
  `/mueble/${segmentoMueble(muebleOrId, nombreOpcional)}`;

const extraerUuid = (param) => {
  if (typeof param !== 'string') return '';
  const limpio = param.trim();
  if (!limpio) return '';
  const matchUuid = limpio.match(UUID_FINAL_RE);
  return matchUuid ? matchUuid[1] : '';
};

const extraerIdDeSlug = (param) => {
  if (typeof param !== 'string') return '';
  const limpio = param.trim();
  if (!limpio) return '';
  const uuid = extraerUuid(limpio);
  if (uuid) return uuid;
  if (!limpio.includes('-')) return limpio;
  const ultimo = limpio.slice(limpio.lastIndexOf('-') + 1);
  return ultimo || limpio;
};

module.exports = {
  slugify,
  segmentoMueble,
  rutaMueble,
  extraerUuid,
  extraerIdDeSlug
};
