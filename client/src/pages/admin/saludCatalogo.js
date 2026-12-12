// Ayudantes puros para la salud del catálogo y los filtros rápidos del inventario.

export const stockDe = (valor) =>
  valor === null || valor === undefined || valor === '' ? 1 : Number(valor);

export const leerStock = (texto) => {
  const limpio = String(texto ?? '').trim();
  if (!/^\d+$/.test(limpio)) {
    return { error: 'Stock no válido (entero entre 0 y 9999)' };
  }
  const n = Number(limpio);
  if (!Number.isInteger(n) || n < 0 || n > 9999) {
    return { error: 'Stock no válido (entero entre 0 y 9999)' };
  }
  return { valor: n };
};

export const tieneStockAgotado = (mueble) => {
  if (mueble?.stock !== null && mueble?.stock !== undefined && mueble?.stock !== '') {
    return Number(mueble.stock) <= 0;
  }
  return mueble?.estado === 'vendido';
};

export const sinMedidas = (mueble) => !String(mueble?.medidas || '').trim();

export const sinSegundaFoto = (mueble) =>
  !Array.isArray(mueble?.imagenes) || mueble.imagenes.length < 2;

const IDIOMAS_TRADUCCION = ['ca', 'en', 'fr'];

export const sinTraducciones = (mueble) =>
  IDIOMAS_TRADUCCION.some(
    (lang) => !String(mueble?.traducciones?.[lang]?.nombre || '').trim()
  );

export const FILTROS_RAPIDOS_INVENTARIO = [
  { id: 'agotado', etiqueta: 'Stock agotado', coincide: tieneStockAgotado },
  { id: 'sin_medidas', etiqueta: 'Sin medidas', coincide: sinMedidas },
  { id: 'sin_segunda_foto', etiqueta: 'Sin 2ª foto', coincide: sinSegundaFoto },
  { id: 'sin_traducciones', etiqueta: 'Sin traducciones', coincide: sinTraducciones }
];
