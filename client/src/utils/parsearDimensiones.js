// Parsea dimensiones numéricas en centímetros { alto, ancho, fondo } desde `medidas` o `descripcion`.
// Devuelve `null` si no se pueden extraer valores positivos seguros.

const MIN_CM = 1;
const MAX_CM = 1000;

const aNumero = (texto) => {
  if (!texto) return null;
  const n = Number(String(texto).replace(',', '.'));
  if (!Number.isFinite(n) || n < MIN_CM || n > MAX_CM) return null;
  return Math.round(n * 10) / 10;
};

const parsearTexto = (texto) => {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim();
  if (!limpio) return null;

  // 1. Etiquetas explícitas: ej. "Alto 85 x Ancho 120 x Fondo 45 cm"
  const matchAlto = limpio.match(/(?:alto|altura)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?/i);
  const matchAncho = limpio.match(/(?:ancho|anchura|largo)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?/i);
  const matchFondo = limpio.match(/(?:fondo|profundidad|prof\.?)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?/i);

  if (matchAlto || matchAncho || matchFondo) {
    const alto = aNumero(matchAlto?.[1]);
    const ancho = aNumero(matchAncho?.[1]);
    const fondo = aNumero(matchFondo?.[1]);
    if (alto !== null || ancho !== null || fondo !== null) {
      return { alto, ancho, fondo };
    }
  }

  // 2. Tres dimensiones: "Ancho x Fondo x Alto cm" (formato habitual de catálogo: ej. 120 x 45 x 85 cm)
  const matchTres = limpio.match(
    /(\d+(?:[.,]\d+)?)\s*(?:x|×|\*)\s*(\d+(?:[.,]\d+)?)\s*(?:x|×|\*)\s*(\d+(?:[.,]\d+)?)\s*cm\b/i
  );
  if (matchTres) {
    const ancho = aNumero(matchTres[1]);
    const fondo = aNumero(matchTres[2]);
    const alto = aNumero(matchTres[3]);
    if (ancho !== null && fondo !== null && alto !== null) {
      return { alto, ancho, fondo };
    }
    return null;
  }

  // 3. Dos dimensiones: "Ancho x Alto cm" (ej. 80 x 50 cm)
  const matchDos = limpio.match(
    /(\d+(?:[.,]\d+)?)\s*(?:x|×|\*)\s*(\d+(?:[.,]\d+)?)\s*cm\b/i
  );
  if (matchDos) {
    const ancho = aNumero(matchDos[1]);
    const alto = aNumero(matchDos[2]);
    if (ancho !== null && alto !== null) {
      return { alto, ancho, fondo: null };
    }
    return null;
  }

  // 4. Una dimensión simple: ej. "90 cm"
  const matchUno = limpio.match(/(\d+(?:[.,]\d+)?)\s*cm\b/i);
  if (matchUno) {
    const alto = aNumero(matchUno[1]);
    if (alto !== null) {
      return { alto, ancho: null, fondo: null };
    }
  }

  return null;
};

export const parsearDimensiones = (medidas, descripcion) => {
  if (medidas && typeof medidas === 'object') {
    return parsearTexto(medidas.medidas) || parsearTexto(medidas.descripcion);
  }
  return parsearTexto(medidas) || parsearTexto(descripcion);
};
