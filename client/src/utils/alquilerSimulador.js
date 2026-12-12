// Espejo de las reglas de servidor (server/src/utils/reglasAlquiler.js) para el orientador
// interactivo de /alquiler-rodajes.
export const DURACION_MIN_DIAS = 1;
export const DURACION_MAX_DIAS = 180;
export const FIANZA_PORCENTAJE = 30;

export const TRAMOS_ALQUILER = Object.freeze([
  Object.freeze({ desdeDias: 7, porcentaje: 0 }),
  Object.freeze({ desdeDias: 30, porcentaje: 0 })
]);

const redondear2 = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;

export const tramoPara = (dias, tramos = TRAMOS_ALQUILER) => {
  const lista = Array.isArray(tramos) ? tramos : TRAMOS_ALQUILER;
  let activo = null;
  for (const tramo of lista) {
    if (dias >= tramo.desdeDias && (!activo || tramo.desdeDias > activo.desdeDias)) {
      activo = tramo;
    }
  }
  return activo;
};

export const calcularOrientacionAlquiler = ({
  dias = DURACION_MIN_DIAS,
  tarifaDiaria = 0,
  entrega = 'almacen',
  tramos = TRAMOS_ALQUILER
} = {}) => {
  const diasNum = Number(dias);
  const diasValidos = Number.isFinite(diasNum)
    ? Math.min(DURACION_MAX_DIAS, Math.max(DURACION_MIN_DIAS, Math.round(diasNum)))
    : DURACION_MIN_DIAS;

  const tarifaNum = Number(tarifaDiaria);
  const tarifaValida = Number.isFinite(tarifaNum) && tarifaNum > 0 ? redondear2(tarifaNum) : 0;

  const tramoActivo = tramoPara(diasValidos, tramos);
  const porcentajeDescuento = tramoActivo ? Math.max(0, Math.min(100, Number(tramoActivo.porcentaje) || 0)) : 0;

  const base = redondear2(diasValidos * tarifaValida);
  const descuento = redondear2(base * (porcentajeDescuento / 100));
  const alquilerNeto = redondear2(base - descuento);
  const fianza = redondear2(alquilerNeto * (FIANZA_PORCENTAJE / 100));

  return {
    dias: diasValidos,
    tarifaDiaria: tarifaValida,
    entrega: entrega === 'entrega' ? 'entrega' : 'almacen',
    tramoActivo,
    porcentajeDescuento,
    base,
    descuento,
    alquilerNeto,
    fianza,
    fianzaPorcentaje: FIANZA_PORCENTAJE
  };
};
