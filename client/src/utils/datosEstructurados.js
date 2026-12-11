import { BRAND } from '../theme/brand.config';
import { rutaMueble } from './slugMueble';
// Datos estructurados (schema.org en JSON-LD) para que Google entienda qué es cada página: la
// ficha de una pieza como un Product, con sus migas de pan. ProductDetail los junta en un @graph y
// se los pasa a useDocumentMeta (jsonLd), que los pone con JavaScript (H34: no hay render en el
// servidor); Google los lee al renderizar la página.
export const WEB_PUBLICA = BRAND.web;

export const urlDeFicha = (muebleOrId) => `${WEB_PUBLICA}${rutaMueble(muebleOrId)}`;
export const urlDeCategoria = (categoria) =>
  `${WEB_PUBLICA}/catalogo?categoria=${encodeURIComponent(categoria)}`;

// Precios ocultos (MOSTRAR_PRECIOS): la API los devuelve a null, y entonces no hay `offers`. Solo
// se publica un precio que la propia ficha ya enseña, nunca uno que no llegue de la API.
const ofertaDe = (mueble, url) => {
  if (!mueble.precio_venta) return undefined;
  const hayStock = Number(mueble.stock ?? 1) > 0;
  const disponibilidad =
    mueble.estado === 'vendido'
      ? 'https://schema.org/SoldOut'
      : mueble.estado === 'disponible' && hayStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock';
  return {
    '@type': 'Offer',
    url,
    price: Number(mueble.precio_venta).toFixed(2),
    priceCurrency: 'EUR',
    availability: disponibilidad,
    itemCondition: 'https://schema.org/UsedCondition',
    seller: { '@type': 'Organization', name: BRAND.nombre },
  };
};

export const productoJsonLd = (mueble) => {
  const url = urlDeFicha(mueble);
  const descripcion = (mueble.descripcion || '').replace(/\s+/g, ' ').trim();
  const material = typeof mueble.material === 'string' ? mueble.material.trim() : '';
  const epoca = typeof mueble.epoca === 'string' ? mueble.epoca.trim() : '';
  const medidas = typeof mueble.medidas === 'string' ? mueble.medidas.trim() : '';
  const datos = {
    '@type': 'Product',
    name: mueble.nombre,
    url,
    itemCondition: 'https://schema.org/UsedCondition',
  };
  if (descripcion) datos.description = descripcion;
  if (mueble.imagenes?.length) datos.image = mueble.imagenes;
  if (mueble.referencia) datos.sku = mueble.referencia;
  if (mueble.categoria) datos.category = mueble.categoria;
  if (material) datos.material = material;
  const propiedades = [];
  if (epoca) propiedades.push({ '@type': 'PropertyValue', name: 'Época', value: epoca });
  if (medidas) propiedades.push({ '@type': 'PropertyValue', name: 'Medidas', value: medidas });
  if (propiedades.length > 0) datos.additionalProperty = propiedades;
  const oferta = ofertaDe(mueble, url);
  if (oferta) datos.offers = oferta;
  return datos;
};

export const migasJsonLd = (mueble) => {
  const migas = [
    { name: 'Inicio', item: `${WEB_PUBLICA}/` },
    { name: 'Catálogo', item: `${WEB_PUBLICA}/catalogo` },
  ];
  if (mueble.categoria) migas.push({ name: mueble.categoria, item: urlDeCategoria(mueble.categoria) });
  migas.push({ name: mueble.nombre, item: urlDeFicha(mueble) });
  return {
    '@type': 'BreadcrumbList',
    itemListElement: migas.map((miga, i) => ({ '@type': 'ListItem', position: i + 1, ...miga })),
  };
};
