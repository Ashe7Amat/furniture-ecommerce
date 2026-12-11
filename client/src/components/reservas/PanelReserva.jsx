// "Alquilar por fechas" en la ficha de una pieza (docs/reservas-diseno.md, 6.2): el calendario, las
// horas y la forma de entrega y recogida, el precio en vivo que calcula el servidor y el botón que
// abre el paso de confirmación. Solo se pinta con el interruptor encendido y si la pieza se puede
// alquilar (lo decide ProductDetail con GET /api/muebles/:id/disponibilidad).
// Reservar exige una cuenta con el email confirmado (T8): sin sesión, el botón abre el inicio de
// sesión de la cesta; sin el email confirmado, se explica y se ofrece otro correo con el enlace.
import { lazy, Suspense, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { useIdioma } from '../../context/LanguageContext';
import { getPresupuestoReserva } from '../../services/api';
import { HORAS_TRAYECTO, eurosDeCentimos, textoDias } from '../../utils/reservas';
import CalendarioReserva from './CalendarioReserva';
import DesgloseReserva from './DesgloseReserva';
import ReservaModal from './ReservaModal';
import PedirEnlaceVerificacion from './PedirEnlaceVerificacion';
import { confirmaEmailParaReservar, CODIGO_OTRA_RESERVA } from './textosReserva';
import '../../styles/Reservas.css';

const AuthModal = lazy(() => import('../AuthModal'));

const SIN_FECHAS = { inicio: null, fin: null };

// Hora y forma de un trayecto (la entrega o la recogida).
const Trayecto = ({ id, titulo, hora, onHora, modo, onModo, t }) => (
  <fieldset className="reserva-trayecto">
    <legend>{titulo}</legend>
    <div className="reserva-trayecto-fila">
      <div className="reserva-trayecto-campo">
        <label htmlFor={`${id}-hora`}>{t('reservas.horaDe', { titulo: titulo.toLowerCase() })}</label>
        <div className="reserva-select-wrapper">
          <select id={`${id}-hora`} value={hora} onChange={(e) => onHora(e.target.value)}>
            {HORAS_TRAYECTO.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <span className="reserva-select-icon" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
      </div>
      <div className="reserva-trayecto-modos">
        {[
          ['domicilio', t('reservas.aDomicilio')],
          ['tienda', t('reservas.enLaTienda')]
        ].map(([valor, texto]) => (
          <label key={valor} className={`reserva-trayecto-modo ${modo === valor ? 'activo' : ''}`}>
            <input type="radio" name={`${id}-modo`} value={valor} checked={modo === valor} onChange={() => onModo(valor)} />
            {valor === 'domicilio' ? (
              <svg className="reserva-modo-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 3h15v13H1z" />
                <path d="M16 8h4l3 3v5h-7V8z" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
            ) : (
              <svg className="reserva-modo-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            )}
            <span>{texto}</span>
          </label>
        ))}
      </div>
    </div>
  </fieldset>
);

const textoReglas = ({ duracion_min_dias: min, duracion_max_dias: max, tramos_descuento: tramos }, lang) => {
  const dMin = textoDias(Math.max(1, min), lang);
  const dMax = textoDias(max, lang);
  if (lang === 'ca') {
    const desc = tramos.filter((t) => t.porcentaje > 0).map((t) => `${t.porcentaje} % des de ${textoDias(t.desde_dias, lang)}`);
    const dur = `Mínim ${dMin}, màxim ${dMax}.`;
    return desc.length ? `${dur} Descompte: ${desc.join(', ')}.` : dur;
  }
  if (lang === 'en') {
    const desc = tramos.filter((t) => t.porcentaje > 0).map((t) => `${t.porcentaje}% from ${textoDias(t.desde_dias, lang)}`);
    const dur = `Minimum ${dMin}, maximum ${dMax}.`;
    return desc.length ? `${dur} Discount: ${desc.join(', ')}.` : dur;
  }
  if (lang === 'fr') {
    const desc = tramos.filter((t) => t.porcentaje > 0).map((t) => `${t.porcentaje} % dès ${textoDias(t.desde_dias, lang)}`);
    const dur = `Minimum ${dMin}, maximum ${dMax}.`;
    return desc.length ? `${dur} Remise : ${desc.join(', ')}.` : dur;
  }
  const descuentos = tramos
    .filter((t) => t.porcentaje > 0)
    .map((t) => `${t.porcentaje} % desde ${textoDias(t.desde_dias)}`);
  const duracion = `Mínimo ${dMin}, máximo ${dMax}.`;
  return descuentos.length ? `${duracion} Descuento: ${descuentos.join(', ')}.` : duracion;
};

const PanelReserva = ({ mueble, disponibilidad, onRecargar, precioEnCabecera = false, anchoCompleto = false }) => {
  const id = useId();
  const auth = useContext(AuthContext);
  const { lang, t } = useIdioma();
  const user = auth?.user ?? null;
  const verificado = user?.email_verificado === true;

  const [fechas, setFechas] = useState(SIN_FECHAS);
  const [horaEntrega, setHoraEntrega] = useState('10:00');
  const [horaRecogida, setHoraRecogida] = useState('10:00');
  const [entrega, setEntrega] = useState('domicilio');
  const [recogida, setRecogida] = useState('domicilio');
  const [presupuesto, setPresupuesto] = useState(null);
  const [aviso, setAviso] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [sesionAbierta, setSesionAbierta] = useState(false);
  const [sesionUsada, setSesionUsada] = useState(false);
  const [trasEntrar, setTrasEntrar] = useState(false);
  const avisoRef = useRef(null);

  // Lo que se reserva: las fechas, las horas y los trayectos. null hasta tener las dos fechas.
  const seleccion = useMemo(
    () =>
      fechas.inicio && fechas.fin
        ? {
            fecha_inicio: fechas.inicio,
            hora_entrega: horaEntrega,
            fecha_fin: fechas.fin,
            hora_recogida: horaRecogida,
            entrega,
            recogida
          }
        : null,
    [fechas, horaEntrega, horaRecogida, entrega, recogida]
  );

  // El precio de la selección, del servidor. Cada respuesta se guarda con la selección que la pidió:
  // si llega una vieja (se cambió la hora mientras tanto), no se enseña.
  useEffect(() => {
    if (!seleccion) return undefined;
    let vigente = true;
    getPresupuestoReserva(mueble.id, seleccion).then((resultado) => {
      if (vigente) setPresupuesto({ para: seleccion, ...resultado });
    });
    return () => {
      vigente = false;
    };
  }, [mueble.id, seleccion]);

  const actual = seleccion && presupuesto?.para === seleccion ? presupuesto : null;
  const listo = Boolean(actual?.data);

  // Tras iniciar sesión desde aquí, si ya había un precio, se sigue al paso de confirmación.
  // (login() y onSuccess llegan juntos, así que aquí ya está la cuenta nueva.)
  useEffect(() => {
    if (!trasEntrar) return;
    setTrasEntrar(false);
    if (verificado && listo) setConfirmando(true);
  }, [trasEntrar, verificado, listo]);

  // El aviso de un 409 se lleva el foco: el paso de confirmación se ha cerrado y el botón que lo abrió
  // está desactivado (ya no hay fechas), así que el foco no tendría a dónde volver.
  useEffect(() => {
    if (aviso) avisoRef.current.focus();
  }, [aviso]);

  const cambiarFechas = (nuevas) => {
    setAviso('');
    setFechas(nuevas);
  };

  const abrirSesion = () => {
    setConfirmando(false);
    setSesionUsada(true);
    setSesionAbierta(true);
  };

  const alPulsarReservar = () => {
    if (!user) abrirSesion();
    else setConfirmando(true);
  };

  // 409 al crear la reserva: esas fechas se acaban de ocupar. Se cierra el paso de confirmación, se
  // borra la selección y se vuelve a pedir el calendario. Si el 409 es por otra reserva suya a medio pagar,
  // las fechas no se han ocupado: se cierra el paso y se avisa, pero se conservan las que había elegido.
  const alConflicto = (mensaje, codigo) => {
    setConfirmando(false);
    if (codigo !== CODIGO_OTRA_RESERVA) {
      setFechas(SIN_FECHAS);
      onRecargar();
    }
    setAviso(mensaje);
  };

  const idNota = `${id}-nota`;
  let nota = null;
  if (!user) nota = t('reservas.notaSinUsuario');
  else if (!verificado) nota = confirmaEmailParaReservar(lang);
  else if (!seleccion) nota = t('reservas.notaSinFechas');

  if (!disponibilidad) {
    return (
      <section className="reserva-panel" aria-labelledby={`${id}-titulo`}>
        <h2 id={`${id}-titulo`} className="reserva-panel-titulo">
          {t('reservas.tituloPanel')}
        </h2>
        <p className="reserva-panel-ayuda">{t('reservas.consultando')}</p>
      </section>
    );
  }

  return (
    <section className={`reserva-panel${anchoCompleto ? ' reserva-panel--ancho' : ''}`} aria-labelledby={`${id}-titulo`}>
      <div className="reserva-panel-cabecera">
        <div className="reserva-panel-cabecera-izq">
          <h2 id={`${id}-titulo`} className="reserva-panel-titulo">
            {t('reservas.tituloPanel')}
          </h2>
          {/* Una pieza que solo se alquila ya enseña su precio por día arriba, en la ficha: no se repite con otro formato. */}
          {!precioEnCabecera && (
            <p className="reserva-panel-precio">
              <strong>{eurosDeCentimos(disponibilidad.precio_dia_centimos)}</strong> {t('reservas.alDia')}
            </p>
          )}
        </div>
        <p className="reserva-panel-reglas">{textoReglas(disponibilidad.reglas, lang)}</p>
      </div>

      <div className="reserva-panel-cuerpo">
        <div className="reserva-panel-col-calendario">
          <CalendarioReserva
            disponibilidad={disponibilidad}
            inicio={fechas.inicio}
            fin={fechas.fin}
            onCambiar={cambiarFechas}
          />
          {aviso && (
            <p className="reserva-cliente-error" role="alert" tabIndex={-1} ref={avisoRef}>
              {aviso}
            </p>
          )}
        </div>

        <div className="reserva-panel-col-opciones">
          <div className="reserva-trayectos">
            <Trayecto
              id={`${id}-entrega`}
              titulo={t('reservas.entrega')}
              hora={horaEntrega}
              onHora={setHoraEntrega}
              modo={entrega}
              onModo={setEntrega}
              t={t}
            />
            <Trayecto
              id={`${id}-recogida`}
              titulo={t('reservas.recogida')}
              hora={horaRecogida}
              onHora={setHoraRecogida}
              modo={recogida}
              onModo={setRecogida}
              t={t}
            />
          </div>
          <p className="reserva-panel-ayuda">{t('reservas.regla24h')}</p>

          <div className="reserva-panel-precio-total" aria-live="polite">
            {seleccion && !actual && <p className="reserva-cargando">{t('reservas.calculandoPrecio')}</p>}
            {actual?.error && (
              <p className="reserva-cliente-error" role="alert">
                {actual.error}
              </p>
            )}
            {listo && <DesgloseReserva presupuesto={actual.data} />}
          </div>

          <button
            type="button"
            className="pd-cta-btn reserva-cta"
            onClick={alPulsarReservar}
            disabled={Boolean(user) && !(verificado && listo)}
            aria-describedby={nota ? idNota : undefined}
          >
            {user ? t('reservas.reservar') : t('reservas.iniciaParaReservar')}
          </button>
          {nota && (
            <p id={idNota} className="reserva-nota">
              {nota}
            </p>
          )}
          {user && !verificado && <PedirEnlaceVerificacion />}
        </div>
      </div>

      {confirmando && listo && (
        <ReservaModal
          mueble={mueble}
          seleccion={seleccion}
          presupuesto={actual.data}
          user={user}
          onClose={() => setConfirmando(false)}
          onConflicto={alConflicto}
          onPedirSesion={abrirSesion}
        />
      )}

      {sesionUsada && (
        <Suspense fallback={null}>
          <AuthModal
            descripcion={t('reservas.authDesc')}
            textoEntrar={t('reservas.authBtn')}
            isOpen={sesionAbierta}
            onClose={() => setSesionAbierta(false)}
            onSuccess={() => setTrasEntrar(true)}
          />
        </Suspense>
      )}
    </section>
  );
};

export default PanelReserva;
