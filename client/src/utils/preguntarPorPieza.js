// Fase C (C3): sin precios a la vista (el servidor los oculta con MOSTRAR_PRECIOS, o la pieza no
// tiene ninguno), el botón de la cesta se sustituye por "Preguntar por esta pieza", que lleva al
// formulario de contacto con la pieza ya escrita en el mensaje. Se pasa por la URL
// (/contacto?pieza=…&ref=…): sobrevive a recargar la página y no hace falta ninguna dependencia.
export const TEXTO_PREGUNTAR = 'Preguntar por esta pieza';

// Lo que se acepta de la URL: es texto que cualquiera puede escribir en un enlace, así que se recorta.
const MAX_NOMBRE = 200;
const MAX_REFERENCIA = 30;

export const rutaPreguntarPorPieza = (mueble) => {
  const params = new URLSearchParams({ pieza: mueble.nombre || '' });
  if (mueble.referencia) params.set('ref', mueble.referencia);
  return `/contacto?${params.toString()}`;
};

// El botón "Alquilar para rodajes" de la portada: al formulario de contacto, con el mensaje empezado.
export const RUTA_ALQUILER = '/contacto?motivo=alquiler';
export const MENSAJE_ALQUILER = 'Hola, queremos alquilar piezas para un rodaje o evento. Os contamos las fechas y lo que buscamos:';

export const rutaConsultarSeleccion = (muebles = []) => {
  const resumen = (Array.isArray(muebles) ? muebles : [])
    .slice(0, 20)
    .map((m) => `${(m?.nombre || '').trim()}${m?.referencia ? ` (ref. ${m.referencia})` : ''}`)
    .filter(Boolean)
    .join(' | ')
    .slice(0, 1500);
  return resumen ? `/contacto?seleccion=${encodeURIComponent(resumen)}` : '/contacto';
};

// El mensaje con el que empieza el formulario de contacto, o '' si la URL no trae ninguna pieza,
// selección ni el motivo del alquiler. Si trae pieza concreta, manda la pieza.
export const mensajeSobrePieza = (searchParams) => {
  const pieza = (searchParams.get('pieza') || '').trim().slice(0, MAX_NOMBRE);
  if (pieza) {
    const ref = (searchParams.get('ref') || '').trim().slice(0, MAX_REFERENCIA);
    return `Hola, me interesa la pieza "${pieza}"${ref ? ` (ref. ${ref})` : ''}. ¿Me podéis dar más información?`;
  }
  const seleccion = (searchParams.get('seleccion') || '').trim().slice(0, 1500);
  if (seleccion) {
    const lineas = seleccion.split(' | ').map((s) => `- ${s.trim()}`).filter((s) => s.length > 2);
    if (lineas.length > 0) {
      return `Hola, me interesan las siguientes piezas de mi selección:\n${lineas.join('\n')}\n¿Me podéis indicar disponibilidad y presupuesto?`;
    }
  }
  return searchParams.get('motivo') === 'alquiler' ? MENSAJE_ALQUILER : '';
};
