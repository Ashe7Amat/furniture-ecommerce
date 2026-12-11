// Textos de las reservas que comparten la ficha, el paso de confirmación y "Mis reservas".
import { eurosDeCentimos, textoDias, textoMeses } from '../../utils/reservas';

// Cómo va la pieza en cada trayecto (entrega y recogida).
export const MODO_TRAYECTO = { domicilio: 'a domicilio', tienda: 'en la tienda' };

const MODO_TRAYECTO_POR_IDIOMA = {
  es: MODO_TRAYECTO,
  ca: { domicilio: 'a domicili', tienda: 'a la botiga' },
  en: { domicilio: 'home delivery', tienda: 'in store' },
  fr: { domicilio: 'à domicile', tienda: 'en boutique' },
};
export const modoTrayecto = (modo, lang = 'es') =>
  (MODO_TRAYECTO_POR_IDIOMA[lang] || MODO_TRAYECTO)[modo] || modo;

// El estado de una reserva del cliente (GET /api/reservas/mias), con la clase de su etiqueta (las de
// los pedidos de Mi cuenta, en pages/Profile.css).
export const ESTADO_RESERVA = {
  esperando_pago: ['Esperando pago', 'badge-warning'],
  confirmada: ['Confirmada', 'badge-success'],
  en_curso: ['En curso', 'badge-info'],
  devuelta: ['Devuelta', 'badge-info'],
  cancelada: ['Cancelada', 'badge-danger'],
  no_confirmada: ['No se pudo confirmar', 'badge-danger']
};

const ESTADOS_POR_IDIOMA = {
  ca: {
    esperando_pago: 'Esperant pagament',
    confirmada: 'Confirmada',
    en_curso: 'En curs',
    devuelta: 'Retornada',
    cancelada: 'Cancel·lada',
    no_confirmada: 'No s’ha pogut confirmar',
  },
  en: {
    esperando_pago: 'Awaiting payment',
    confirmada: 'Confirmed',
    en_curso: 'In progress',
    devuelta: 'Returned',
    cancelada: 'Cancelled',
    no_confirmada: 'Could not confirm',
  },
  fr: {
    esperando_pago: 'En attente de paiement',
    confirmada: 'Confirmée',
    en_curso: 'En cours',
    devuelta: 'Restituée',
    cancelada: 'Annulée',
    no_confirmada: 'Confirmation impossible',
  },
};

export const estadoReserva = (estado, lang = 'es') => {
  const [etiquetaEs, clase] = ESTADO_RESERVA[estado] || [estado, 'badge-warning'];
  const etiqueta = ESTADOS_POR_IDIOMA[lang]?.[estado] || etiquetaEs;
  return [etiqueta, clase];
};

// El `codigo` del 409 de crear la reserva cuando hay otra reserva suya a medio pagar (las fechas siguen libres).
export const CODIGO_OTRA_RESERVA = 'otra_reserva_en_curso';

export const CONFIRMA_EMAIL_PARA_RESERVAR = 'Confirma tu email para poder reservar.';
export const confirmaEmailParaReservar = (lang = 'es') => ({
  es: CONFIRMA_EMAIL_PARA_RESERVAR,
  ca: 'Confirma el teu email per poder reservar.',
  en: 'Confirm your email to book.',
  fr: 'Confirmez votre email pour pouvoir réserver.',
}[lang] || CONFIRMA_EMAIL_PARA_RESERVAR);

// El paso de confirmación, si el servidor responde 401 al crear la reserva.
export const SESION_CADUCADA = 'Tu sesión ha caducado. Vuelve a iniciar sesión para reservar.';
export const sesionCaducada = (lang = 'es') => ({
  es: SESION_CADUCADA,
  ca: 'La teva sessió ha caducat. Torna a iniciar sessió per reservar.',
  en: 'Your session has expired. Please sign in again to book.',
  fr: 'Votre session a expiré. Reconnectez-vous pour réserver.',
}[lang] || SESION_CADUCADA);

// Los plazos del calendario, escritos debajo de él para que la clienta sepa por qué hay días que no puede
// elegir. Solo dice lo que el servidor ha mandado (`reglas` de GET /api/muebles/:id/disponibilidad).
export const textoPlazos = (
  {
    antelacion_min_dias: min,
    antelacion_max_meses: meses,
    dias_margen: margen,
    dias_max_hasta_recogida: tope
  },
  lang = 'es'
) => {
  const partes = [];
  const dMin = Number.isFinite(min) ? textoDias(min, lang) : '';
  const mMax = Number.isFinite(meses) ? textoMeses(meses, lang) : '';
  const dTope = Number.isFinite(tope) ? textoDias(tope, lang) : '';

  if (Number.isFinite(min) && Number.isFinite(tope)) {
    if (lang === 'ca') {
      const rec = `la recollida ha de ser, com a molt tard, d'aquí a ${dTope}`;
      partes.push(min > 0 ? `Es reserva amb ${dMin} d'antelació com a mínim, i ${rec}.` : `Es pot reservar des d'avui, i ${rec}.`);
    } else if (lang === 'en') {
      const rec = `pickup must be within ${dTope} at the latest`;
      partes.push(min > 0 ? `Book at least ${dMin} in advance, and ${rec}.` : `Available from today, and ${rec}.`);
    } else if (lang === 'fr') {
      const rec = `la reprise doit avoir lieu au plus tard dans ${dTope}`;
      partes.push(min > 0 ? `Réservation au moins ${dMin} à l’avance, et ${rec}.` : `Réservable dès aujourd’hui, et ${rec}.`);
    } else {
      const recogida = `la recogida tiene que ser, como muy tarde, dentro de ${dTope}`;
      partes.push(
        min > 0
          ? `Se reserva con ${dMin} de antelación como mínimo, y ${recogida}.`
          : `Se puede reservar desde hoy, y ${recogida}.`
      );
    }
  } else if (Number.isFinite(min) && Number.isFinite(meses)) {
    if (lang === 'ca') {
      partes.push(min > 0 ? `Es reserva amb ${dMin} d'antelació com a mínim i fins a ${mMax} vista.` : `Es pot reservar des d'avui i fins a ${mMax} vista.`);
    } else if (lang === 'en') {
      partes.push(min > 0 ? `Book at least ${dMin} in advance and up to ${mMax} ahead.` : `Available from today and up to ${mMax} ahead.`);
    } else if (lang === 'fr') {
      partes.push(min > 0 ? `Réservation au moins ${dMin} à l’avance et jusqu’à ${mMax} à l’avance.` : `Réservable dès aujourd’hui et jusqu’à ${mMax} à l’avance.`);
    } else {
      partes.push(
        min > 0
          ? `Se reserva con ${dMin} de antelación como mínimo y hasta ${mMax} vista.`
          : `Se puede reservar desde hoy y hasta ${mMax} vista.`
      );
    }
  }

  if (Number.isFinite(margen) && margen > 0) {
    if (lang === 'ca') {
      partes.push(`Després de cada recollida deixem ${margen === 1 ? '1 dia lliure' : `${margen} dies lliures`} abans de la reserva següent.`);
    } else if (lang === 'en') {
      partes.push(`After each pickup we leave ${margen === 1 ? '1 free day' : `${margen} free days`} before the next booking.`);
    } else if (lang === 'fr') {
      partes.push(`Après chaque reprise, nous laissons ${margen === 1 ? '1 jour libre' : `${margen} jours libres`} avant la réservation suivante.`);
    } else {
      partes.push(
        `Después de cada recogida dejamos ${margen === 1 ? '1 día libre' : `${margen} días libres`} antes de la siguiente reserva.`
      );
    }
  }
  return partes.join(' ');
};

// Por qué no se puede elegir un día (motivoNoElegible), para quien lo oye con un lector de pantalla.
export const textoMotivo = (motivo, reglas = {}, lang = 'es') => {
  const { antelacion_min_dias: antelacion, antelacion_max_meses: meses } = reglas;
  if (lang === 'ca') {
    switch (motivo) {
      case 'pasado': return 'ja ha passat';
      case 'antelacion': return Number.isFinite(antelacion) ? `es reserva amb ${textoDias(antelacion, lang)} d'antelació` : 'falta antelació';
      case 'lejos': return Number.isFinite(meses) ? `es reserva fins a ${textoMeses(meses, lang)} vista` : 'encara no es pot reservar';
      case 'sin_hueco': return 'no hi cap un lloguer abans de la reserva següent';
      case 'duracion_min': return `el lloguer mínim és de ${textoDias(Math.max(1, reglas.duracion_min_dias ?? 1), lang)}`;
      case 'duracion_max': return Number.isFinite(reglas.duracion_max_dias) ? `el lloguer màxim és de ${textoDias(reglas.duracion_max_dias, lang)}` : 'el lloguer és massa llarg';
      case 'recogida_tope': return Number.isFinite(reglas.dias_max_hasta_recogida) ? `la recollida ha de ser d'aquí a ${textoDias(reglas.dias_max_hasta_recogida, lang)} com a màxim` : 'la recollida queda massa lluny';
      default: return 'ocupat';
    }
  }
  if (lang === 'en') {
    switch (motivo) {
      case 'pasado': return 'already passed';
      case 'antelacion': return Number.isFinite(antelacion) ? `requires ${textoDias(antelacion, lang)} notice` : 'more notice required';
      case 'lejos': return Number.isFinite(meses) ? `bookable up to ${textoMeses(meses, lang)} ahead` : 'not open for booking yet';
      case 'sin_hueco': return 'no room before the next booking';
      case 'duracion_min': return `minimum rental is ${textoDias(Math.max(1, reglas.duracion_min_dias ?? 1), lang)}`;
      case 'duracion_max': return Number.isFinite(reglas.duracion_max_dias) ? `maximum rental is ${textoDias(reglas.duracion_max_dias, lang)}` : 'rental is too long';
      case 'recogida_tope': return Number.isFinite(reglas.dias_max_hasta_recogida) ? `pickup must be within ${textoDias(reglas.dias_max_hasta_recogida, lang)}` : 'pickup is too far away';
      default: return 'booked';
    }
  }
  if (lang === 'fr') {
    switch (motivo) {
      case 'pasado': return 'déjà passé';
      case 'antelacion': return Number.isFinite(antelacion) ? `réservation ${textoDias(antelacion, lang)} à l’avance` : 'délai insuffisant';
      case 'lejos': return Number.isFinite(meses) ? `réservable jusqu’à ${textoMeses(meses, lang)} à l’avance` : 'pas encore réservable';
      case 'sin_hueco': return 'pas assez de marge avant la réservation suivante';
      case 'duracion_min': return `la location minimale est de ${textoDias(Math.max(1, reglas.duracion_min_dias ?? 1), lang)}`;
      case 'duracion_max': return Number.isFinite(reglas.duracion_max_dias) ? `la location maximale est de ${textoDias(reglas.duracion_max_dias, lang)}` : 'la location est trop longue';
      case 'recogida_tope': return Number.isFinite(reglas.dias_max_hasta_recogida) ? `la reprise doit avoir lieu sous ${textoDias(reglas.dias_max_hasta_recogida, lang)} maximum` : 'la reprise est trop éloignée';
      default: return 'réservé';
    }
  }
  switch (motivo) {
    case 'pasado':
      return 'ya ha pasado';
    case 'antelacion':
      return Number.isFinite(antelacion) ? `se reserva con ${textoDias(antelacion)} de antelación` : 'falta antelación';
    case 'lejos':
      return Number.isFinite(meses) ? `se reserva hasta ${textoMeses(meses)} vista` : 'todavía no se puede reservar';
    case 'sin_hueco':
      return 'no cabe un alquiler antes de la siguiente reserva';
    case 'duracion_min':
      return `el alquiler mínimo es de ${textoDias(Math.max(1, reglas.duracion_min_dias ?? 1))}`;
    case 'duracion_max':
      return Number.isFinite(reglas.duracion_max_dias)
        ? `el alquiler máximo es de ${textoDias(reglas.duracion_max_dias)}`
        : 'el alquiler es demasiado largo';
    case 'recogida_tope':
      return Number.isFinite(reglas.dias_max_hasta_recogida)
        ? `la recogida tiene que ser dentro de ${textoDias(reglas.dias_max_hasta_recogida)} como mucho`
        : 'la recogida queda demasiado lejos';
    default:
      return 'ocupado';
  }
};

// Una reserva pagada que no se pudo confirmar (las fechas se ocuparon mientras pagaba): el mismo mensaje que
// la página de vuelta del pago.
export const TEXTO_NO_CONFIRMADA =
  'Hemos recibido tu pago, pero esas fechas ya no estaban libres. Te devolveremos el importe y te escribiremos por email.';
export const textoNoConfirmada = (lang = 'es') => ({
  es: TEXTO_NO_CONFIRMADA,
  ca: 'Hem rebut el teu pagament, però aquestes dates ja no estaven lliures. Et retornarem l’import i t’escriurem per email.',
  en: 'We received your payment, but those dates were no longer free. We will refund you and write by email.',
  fr: 'Nous avons bien reçu votre paiement, mais ces dates n’étaient plus disponibles. Nous vous rembourserons et vous écrirons par email.',
}[lang] || TEXTO_NO_CONFIRMADA);

// Lo que se le devuelve a la clienta de una reserva cancelada, y si ya está hecho.
export const textoReembolso = ({ importe_centimos: importe, hecho }, lang = 'es') => {
  const monto = eurosDeCentimos(importe);
  if (lang === 'ca') return hecho ? `Hem retornat ${monto} a la teva targeta.` : `Et retornarem ${monto} a la teva targeta.`;
  if (lang === 'en') return hecho ? `We have refunded ${monto} to your card.` : `We will refund ${monto} to your card.`;
  if (lang === 'fr') return hecho ? `Nous avons remboursé ${monto} sur votre carte.` : `Nous rembourserons ${monto} sur votre carte.`;
  return hecho
    ? `Hemos devuelto ${monto} a tu tarjeta.`
    : `Te devolveremos ${monto} a tu tarjeta.`;
};
