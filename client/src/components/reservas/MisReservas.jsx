// "Mis reservas" en Mi cuenta (docs/reservas-diseno.md, 8.4): las reservas del cliente con sus fechas,
// su estado y su total, y la solicitud de cancelación. En la primera versión el cliente no cancela:
// pide que se cancele (con un motivo opcional) y el administrador decide el reembolso.
// Profile.jsx solo la pinta con el interruptor encendido y el email confirmado.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useIdioma } from '../../context/LanguageContext';
import { getMisReservas, retomarPagoReserva, solicitarCancelacionReserva } from '../../services/api';
import { eurosDeCentimos, fechaLarga, horaDeMadrid, textoDias } from '../../utils/reservas';
import { PLACEHOLDER_IMG } from '../../utils/images';
import { rutaMueble } from '../../utils/slugMueble';
import { estadoReserva, modoTrayecto, textoReembolso, textoNoConfirmada } from './textosReserva';
import '../../styles/Reservas.css';

const MAX_MOTIVO = 500;

const TarjetaReserva = ({ reserva, onActualizar, onPlazoTerminado }) => {
  const id = useId();
  const { lang, t } = useIdioma();
  const [formAbierto, setFormAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const [foco, setFoco] = useState(null);
  const refs = { motivo: useRef(null), boton: useRef(null), mensaje: useRef(null) };
  useEffect(() => {
    if (foco) refs[foco].current.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foco]);

  const [etiqueta, clase] = estadoReserva(reserva.estado, lang);
  const { pieza } = reserva;

  const abrir = () => {
    setError('');
    setFormAbierto(true);
    setFoco('motivo');
  };
  const cerrar = () => {
    setFormAbierto(false);
    setFoco('boton');
  };
  const seguirPago = async () => {
    setPagando(true);
    setErrorPago('');
    const { data, error: fallo, status } = await retomarPagoReserva(reserva.id);
    if (data?.url) {
      window.location.assign(data.url);
      return;
    }
    setPagando(false);
    if (status === 409 || status === 404) {
      onPlazoTerminado(fallo);
      return;
    }
    setErrorPago(fallo);
  };

  const enviar = async (event) => {
    event.preventDefault();
    setEnviando(true);
    setError('');
    const texto = motivo.trim();
    const { data, error: fallo } = await solicitarCancelacionReserva(reserva.id, texto || undefined);
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setFormAbierto(false);
    setMensaje(data?.mensaje || t('reservas.solicitudRecibida'));
    setFoco('mensaje');
    onActualizar({ ...reserva, cancelacion_solicitada: true, puede_solicitar_cancelacion: false });
  };

  return (
    <article className="reserva-item" aria-labelledby={`${id}-titulo`}>
      <div className="reserva-item-cabecera">
        <img src={pieza.imagen || PLACEHOLDER_IMG} alt="" className="reserva-item-foto" loading="lazy" decoding="async" />
        <div className="reserva-item-titulo">
          <h3 id={`${id}-titulo`}>
            <Link to={rutaMueble(pieza)}>{pieza.nombre}</Link>
          </h3>
          <p className="reserva-item-ref">{t('reservas.misReservaNum', { ref: reserva.referencia })}</p>
        </div>
        <div className="reserva-item-estados">
          <span className={`order-status ${clase}`}>{etiqueta}</span>
          {reserva.cancelacion_solicitada && <span className="order-status badge-warning">{t('reservas.cancelacionSolicitada')}</span>}
        </div>
      </div>

      <dl className="reserva-item-datos">
        <div>
          <dt>{t('reservas.entrega')}</dt>
          <dd>
            {fechaLarga(reserva.fecha_inicio, lang)}, {t('reservas.aLas')} {reserva.hora_entrega}, {modoTrayecto(reserva.modo_entrega, lang)}
          </dd>
        </div>
        <div>
          <dt>{t('reservas.recogida')}</dt>
          <dd>
            {fechaLarga(reserva.fecha_fin, lang)}, {t('reservas.aLas')} {reserva.hora_recogida}, {modoTrayecto(reserva.modo_devolucion, lang)}
          </dd>
        </div>
        {reserva.direccion_entrega && (
          <div>
            <dt>{t('reservas.direccionLabel')}</dt>
            <dd>{reserva.direccion_entrega}</dd>
          </div>
        )}
        <div>
          <dt>{t('reservas.total')}</dt>
          <dd>
            {eurosDeCentimos(reserva.importe_total_centimos)} ({textoDias(reserva.dias, lang)})
          </dd>
        </div>
      </dl>

      {reserva.estado === 'esperando_pago' && (
        <div className="reserva-item-pago">
          <p className="reserva-item-ayuda">
            {reserva.pago_hasta
              ? t('reservas.pagoHasta', { hora: horaDeMadrid(reserva.pago_hasta) })
              : t('reservas.pagoSinHora')}
          </p>
          {errorPago && (
            <p className="reserva-cliente-error" role="alert">
              {errorPago}
            </p>
          )}
          <button type="button" className="reserva-boton" onClick={seguirPago} disabled={pagando}>
            {pagando ? t('reservas.conectandoPago') : t('reservas.seguirPago')}
          </button>
        </div>
      )}
      {reserva.estado === 'no_confirmada' && <p className="reserva-item-ayuda">{textoNoConfirmada(lang)}</p>}
      {reserva.estado === 'cancelada' && reserva.reembolso && (
        <p className="reserva-item-ayuda">{textoReembolso(reserva.reembolso, lang)}</p>
      )}

      {mensaje && (
        <p className="reserva-item-mensaje" role="status" tabIndex={-1} ref={refs.mensaje}>
          {mensaje}
        </p>
      )}

      {reserva.puede_solicitar_cancelacion && !formAbierto && (
        <button type="button" className="reserva-enlace" ref={refs.boton} onClick={abrir}>
          {t('reservas.solicitarCancelacion')}
        </button>
      )}

      {formAbierto && (
        <form className="reserva-item-cancelar" onSubmit={enviar}>
          <label htmlFor={`${id}-motivo`}>{t('reservas.motivoOpcional')}</label>
          <textarea
            id={`${id}-motivo`}
            ref={refs.motivo}
            rows={3}
            maxLength={MAX_MOTIVO}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <p className="reserva-item-ayuda">
            {t('reservas.motivoNota')}
          </p>
          {error && (
            <p className="reserva-cliente-error" role="alert">
              {error}
            </p>
          )}
          <div className="reserva-item-botones">
            <button type="submit" className="reserva-boton" disabled={enviando}>
              {enviando ? t('reservas.enviando') : t('reservas.enviarSolicitud')}
            </button>
            <button type="button" className="reserva-enlace" onClick={cerrar} disabled={enviando}>
              {t('reservas.noVolver')}
            </button>
          </div>
        </form>
      )}
    </article>
  );
};

const MisReservas = () => {
  const { t } = useIdioma();
  const [carga, setCarga] = useState({ estado: 'cargando' });
  const [aviso, setAviso] = useState('');
  const ultimaCarga = useRef(0);

  const cargar = useCallback(() => {
    const numero = ++ultimaCarga.current;
    setCarga({ estado: 'cargando' });
    getMisReservas().then(({ data, error, codigo }) => {
      if (numero !== ultimaCarga.current) return;
      if (codigo === 'email_no_verificado') setCarga({ estado: 'sin-verificar' });
      else if (error) setCarga({ estado: 'error', error });
      else setCarga({ estado: 'lista', reservas: Array.isArray(data) ? data : [] });
    });
  }, []);

  useEffect(() => {
    cargar();
    return () => {
      ultimaCarga.current += 1;
    };
  }, [cargar]);

  const actualizar = (nueva) =>
    setCarga((actual) => ({
      ...actual,
      reservas: actual.reservas.map((r) => (r.id === nueva.id ? nueva : r))
    }));

  const plazoTerminado = (mensaje) => {
    setAviso(mensaje);
    cargar();
  };

  if (carga.estado === 'cargando') {
    return (
      <>
        {aviso && (
          <p className="reserva-cliente-error" role="alert">
            {aviso}
          </p>
        )}
        <p className="empty-tab-text">{t('reservas.cargandoReservas')}</p>
      </>
    );
  }
  if (carga.estado === 'sin-verificar') return <p className="empty-tab-text">{t('reservas.confirmaReservas')}</p>;
  if (carga.estado === 'error') {
    return (
      <div className="empty-tab-text" role="alert">
        <p>{carga.error}</p>
        <button type="button" className="reserva-enlace" onClick={cargar}>
          {t('reservas.reintentar')}
        </button>
      </div>
    );
  }
  const avisoLista = aviso && (
    <p className="reserva-cliente-error" role="alert">
      {aviso}
    </p>
  );
  if (carga.reservas.length === 0) {
    return (
      <div className="empty-tab empty-tab--reservas">
        {avisoLista}
        <p className="empty-tab-text">{t('reservas.vacio')}</p>
        <Link to="/catalogo" className="empty-tab-btn">
          {t('reservas.explorarCatalogo')}
        </Link>
      </div>
    );
  }
  return (
    <>
      {avisoLista}
      <ul className="mis-reservas-lista">
        {carga.reservas.map((reserva) => (
          <li key={reserva.id}>
            <TarjetaReserva reserva={reserva} onActualizar={actualizar} onPlazoTerminado={plazoTerminado} />
          </li>
        ))}
      </ul>
    </>
  );
};

export default MisReservas;
