// Calendario de un mes para elegir la entrega y la recogida de una reserva (docs/reservas-diseno.md,
// 6.2). Propio, sin dependencias: una tabla de lunes a domingo con un <button> por día. Cada botón
// lleva su fecha completa para los lectores de pantalla ("lunes, 2 de noviembre de 2026, entrega"),
// y los días que no se pueden elegir están desactivados. El primer clic elige la entrega y el
// segundo, la recogida (ver seleccionFechas.js).
import { useId, useRef, useState } from 'react';
import { useIdioma } from '../../context/LanguageContext';
import { sumarMeses, semanasDelMes, nombreDelMes, fechaLarga } from '../../utils/reservas';
import { GRUPO_DE_MOTIVO, diaElegible, mesesVisibles, motivoNoElegible, seleccionTrasElegir } from './seleccionFechas';
import { textoMotivo, textoPlazos } from './textosReserva';

const DIAS_POR_IDIOMA = {
  es: [['L', 'lunes'], ['M', 'martes'], ['X', 'miércoles'], ['J', 'jueves'], ['V', 'viernes'], ['S', 'sábado'], ['D', 'domingo']],
  ca: [['Dl', 'dilluns'], ['Dm', 'dimarts'], ['Dc', 'dimecres'], ['Dj', 'dijous'], ['Dv', 'divendres'], ['Ds', 'dissabte'], ['Dg', 'diumenge']],
  en: [['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday'], ['S', 'Sunday']],
  fr: [['L', 'lundi'], ['M', 'mardi'], ['M', 'mercredi'], ['J', 'jeudi'], ['V', 'vendredi'], ['S', 'samedi'], ['D', 'dimanche']],
};

const conMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

const instrucciones = ({ inicio, fin }, lang) => {
  if (lang === 'ca') {
    if (!inicio) return 'Tria el dia de lliurament.';
    if (!fin) return `Lliurament el ${fechaLarga(inicio, lang)}. Ara tria el dia de recollida.`;
    return `Lliurament el ${fechaLarga(inicio, lang)} i recollida el ${fechaLarga(fin, lang)}.`;
  }
  if (lang === 'en') {
    if (!inicio) return 'Choose the delivery date.';
    if (!fin) return `Delivery on ${fechaLarga(inicio, lang)}. Now choose the pickup date.`;
    return `Delivery on ${fechaLarga(inicio, lang)} and pickup on ${fechaLarga(fin, lang)}.`;
  }
  if (lang === 'fr') {
    if (!inicio) return 'Choisissez la date de livraison.';
    if (!fin) return `Livraison le ${fechaLarga(inicio, lang)}. Choisissez maintenant la date de reprise.`;
    return `Livraison le ${fechaLarga(inicio, lang)} et reprise le ${fechaLarga(fin, lang)}.`;
  }
  if (!inicio) return 'Elige el día de entrega.';
  if (!fin) return `Entrega el ${fechaLarga(inicio)}. Ahora elige el día de recogida.`;
  return `Entrega el ${fechaLarga(inicio)} y recogida el ${fechaLarga(fin)}.`;
};

const PAPEL_ETIQUETA = {
  es: { entrega: 'entrega', recogida: 'recogida', noDisp: 'no disponible' },
  ca: { entrega: 'lliurament', recogida: 'recollida', noDisp: 'no disponible' },
  en: { entrega: 'delivery', recogida: 'pickup', noDisp: 'unavailable' },
  fr: { entrega: 'livraison', recogida: 'reprise', noDisp: 'indisponible' },
};

const CalendarioReserva = ({ disponibilidad, inicio, fin, onCambiar }) => {
  const idMes = useId();
  const { lang, t } = useIdioma();
  const instruccionesRef = useRef(null);
  const { primero, ultimo } = mesesVisibles(disponibilidad);
  const [mesElegido, setMesElegido] = useState(disponibilidad.primer_inicio_posible.slice(0, 7));
  // Si la disponibilidad se recarga con otros límites, el mes se queda dentro de ellos.
  const mes = mesElegido < primero ? primero : mesElegido > ultimo ? ultimo : mesElegido;
  const seleccion = { inicio, fin };
  const diasSemana = DIAS_POR_IDIOMA[lang] || DIAS_POR_IDIOMA.es;
  const papeles = PAPEL_ETIQUETA[lang] || PAPEL_ETIQUETA.es;

  const dia = (fecha) => {
    const elegible = diaElegible(seleccion, fecha, disponibilidad);
    const papel = fecha === inicio ? 'entrega' : fecha === fin ? 'recogida' : null;
    const enRango = inicio && fin && fecha > inicio && fecha < fin;
    // Por qué no se puede pulsar: rayado si lo tiene otra reserva, apagado si está fuera de plazo.
    const motivo = elegible ? null : motivoNoElegible(seleccion, fecha, disponibilidad);
    const clases = [
      'cal-reserva-dia',
      papel && `cal-reserva-dia--${papel}`,
      enRango && 'cal-reserva-dia--rango',
      motivo && `cal-reserva-dia--${GRUPO_DE_MOTIVO[motivo]}`
    ]
      .filter(Boolean)
      .join(' ');
    const etiqueta = `${fechaLarga(fecha, lang)}${
      papel ? `, ${papeles[papel]}` : motivo ? `, ${papeles.noDisp}: ${textoMotivo(motivo, disponibilidad.reglas, lang)}` : ''
    }`;
    const soloAnunciado = !elegible && papel !== null;
    return (
      <button
        type="button"
        className={clases}
        aria-label={etiqueta}
        aria-pressed={papel !== null}
        disabled={!elegible && !soloAnunciado}
        aria-disabled={soloAnunciado || undefined}
        onClick={() => {
          if (elegible) onCambiar(seleccionTrasElegir(seleccion, fecha));
        }}
      >
        {Number(fecha.slice(8))}
      </button>
    );
  };

  const navegar = (etiqueta, simbolo, bloqueado, paso) => (
    <button
      type="button"
      className="cal-reserva-nav"
      aria-label={etiqueta}
      aria-disabled={bloqueado || undefined}
      onClick={() => {
        if (!bloqueado) setMesElegido(sumarMeses(mes, paso));
      }}
    >
      {simbolo}
    </button>
  );

  return (
    <div className="cal-reserva">
      <div className="cal-reserva-cabecera">
        {navegar(t('reservas.mesAnterior'), '‹', mes <= primero, -1)}
        <h3 id={idMes} className="cal-reserva-mes" aria-live="polite">
          {conMayuscula(nombreDelMes(mes, lang))}
        </h3>
        {navegar(t('reservas.mesSiguiente'), '›', mes >= ultimo, 1)}
      </div>

      <table className="cal-reserva-tabla" aria-labelledby={idMes}>
        <thead>
          <tr>
            {diasSemana.map(([corto, largo]) => (
              <th key={largo} scope="col">
                <abbr title={largo}>{corto}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanasDelMes(mes).map((semana) => (
            <tr key={semana.find(Boolean)}>
              {semana.map((fecha, i) => (
                <td key={fecha || `hueco-${i}`}>{fecha && dia(fecha)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="cal-reserva-leyenda">
        <li className="cal-reserva-leyenda--libre">{t('reservas.libre')}</li>
        <li className="cal-reserva-leyenda--ocupado">{t('reservas.ocupado')}</li>
        <li className="cal-reserva-leyenda--fuera">{t('reservas.fueraPlazo')}</li>
        <li className="cal-reserva-leyenda--elegido">{t('reservas.tusFechas')}</li>
      </ul>
      {textoPlazos(disponibilidad.reglas, lang) && (
        <p className="cal-reserva-reglas">{textoPlazos(disponibilidad.reglas, lang)}</p>
      )}

      <div className="cal-reserva-pie">
        <p className="cal-reserva-instrucciones" aria-live="polite" tabIndex={-1} ref={instruccionesRef}>
          {instrucciones(seleccion, lang)}
        </p>
        {inicio && (
          <button
            type="button"
            className="cal-reserva-borrar"
            onClick={() => {
              onCambiar({ inicio: null, fin: null });
              instruccionesRef.current.focus();
            }}
          >
            {t('reservas.borrarFechas')}
          </button>
        )}
      </div>
    </div>
  );
};

export default CalendarioReserva;
