import { BRAND } from '../../theme/brand.config';
import { rutaMueble } from '../../utils/slugMueble';
export { trazadoQr } from '../../utils/qr';

// Etiquetas con QR para las piezas del inventario (21 oct 2026). El QR se genera en el navegador con
// qrcode-generator (sin dependencias, unos 5 KB comprimido) y se pinta como SVG, que se imprime nítido
// a cualquier tamaño.

// La web pública. Es la de sitemap.xml y robots.txt: el QR tiene que llevar a la ficha aunque la
// etiqueta se imprima desde una preview o desde local.
export const WEB_PUBLICA = BRAND.web;

export const urlFicha = (mueble) => `${WEB_PUBLICA}${rutaMueble(mueble)}`;

// Etiquetas por hoja A4: 2 columnas y 3 filas.
export const ETIQUETAS_POR_HOJA = 6;

export const enHojas = (piezas, porHoja = ETIQUETAS_POR_HOJA) => {
  const hojas = [];
  for (let i = 0; i < piezas.length; i += porHoja) hojas.push(piezas.slice(i, i + porHoja));
  return hojas;
};
