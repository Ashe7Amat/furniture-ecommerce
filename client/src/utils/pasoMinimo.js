import { parsearDimensiones } from './parsearDimensiones';

const UMBRAL_PASO_MINIMO_CM = 45;
const MARGEN_MANIOBRA_CM = 5;

/**
 * Calcula el paso mínimo recomendado (puerta / ascensor) en cm a partir de las dimensiones
 * de la pieza, añadiendo un margen de maniobra de 5 cm sobre su eje más estrecho.
 * Devuelve null si no hay medidas parseables o si la pieza cabe por cualquier puerta estándar.
 */
export const calcularPasoMinimo = (medidas, descripcion) => {
  const dims = parsearDimensiones(medidas, descripcion);
  if (!dims) return null;

  const ejes = [dims.alto, dims.ancho, dims.fondo].filter(
    (valor) => typeof valor === 'number' && valor > 0
  );
  const dimensionMinima = Math.min(...ejes);
  if (dimensionMinima <= UMBRAL_PASO_MINIMO_CM) return null;

  return Math.ceil(dimensionMinima + MARGEN_MANIOBRA_CM);
};
