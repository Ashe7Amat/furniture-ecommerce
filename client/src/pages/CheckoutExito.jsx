import { useEffect, useState, useContext, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { confirmarSesionPago } from '../services/api';
import { CartContext } from '../context/CartContext';
import { useIdioma } from '../context/LanguageContext';
import { reservasActivas } from '../utils/reservas';
import '../styles/CheckoutResultado.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

const RESERVA_CLAVES = {
  confirmada: {
    icono: 'ok',
    tituloKey: 'checkoutResult.reservaConfirmadaTitulo',
    respaldoKey: 'checkoutResult.reservaConfirmadaDesc',
  },
  conflicto: {
    icono: 'error',
    tituloKey: 'checkoutResult.reservaConflictoTitulo',
    respaldoKey: 'checkoutResult.reservaConflictoDesc',
  },
  procesando: {
    icono: 'ok',
    tituloKey: 'checkoutResult.reservaProcesandoTitulo',
    respaldoKey: 'checkoutResult.reservaProcesandoDesc',
  },
  cancelada: {
    icono: 'error',
    tituloKey: 'checkoutResult.reservaCanceladaTitulo',
    respaldoKey: 'checkoutResult.reservaCanceladaDesc',
  },
};

const CheckoutExito = () => {
  const { t } = useIdioma();
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('checkoutResult.exitoSeoTitle'), noindex: true });
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const { emptyCart } = useContext(CartContext);
  const [estado, setEstado] = useState('confirmando'); // confirmando, ok, reserva, error
  const [mensajeError, setMensajeError] = useState('');
  const [reserva, setReserva] = useState(null);
  const yaConfirmado = useRef(false);
  const tituloReserva = useRef(null);

  useEffect(() => {
    if (!sessionId) {
      setEstado('error');
      setMensajeError(t('checkoutResult.sinSession'));
      return;
    }
    if (yaConfirmado.current) return; // evita doble llamada en StrictMode
    yaConfirmado.current = true;

    confirmarSesionPago(sessionId).then((res) => {
      if (res && res.success && res.tipo === 'reserva') {
        // Una reserva no pasa por la cesta (6.1): la cesta se queda como estaba.
        const cfg = RESERVA_CLAVES[res.estado] || RESERVA_CLAVES.procesando;
        setReserva({ icono: cfg.icono, tituloKey: cfg.tituloKey, respaldoKey: cfg.respaldoKey, mensaje: res.message });
        setEstado('reserva');
      } else if (res && res.success) {
        emptyCart();
        setEstado('ok');
      } else {
        setEstado('error');
        setMensajeError(res?.error || t('checkoutResult.noConfirmadoFallback'));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (estado === 'reserva') tituloReserva.current?.focus();
  }, [estado]);

  return (
    <div className="checkout-resultado-page">
      <div className="checkout-resultado-box">
        {estado === 'confirmando' && (
          <>
            <div className="classic-spinner" style={{ margin: '0 auto 24px' }}></div>
            <h1>{t('checkoutResult.confirmandoTitulo')}</h1>
            <p>{t('checkoutResult.confirmandoSub')}</p>
          </>
        )}

        {estado === 'ok' && (
          <>
            <div className="success-icon">✓</div>
            <h1>{t('checkoutResult.okTitulo')}</h1>
            <p className="success-msg">
              {t('checkoutResult.okSub')}
            </p>
            <Link to="/catalogo" className="checkout-btn-solid">{t('checkoutResult.volverTienda')}</Link>
          </>
        )}

        {estado === 'reserva' && (
          <>
            {reserva.icono === 'ok' ? <div className="success-icon">✓</div> : <div className="error-icon">!</div>}
            <h1 ref={tituloReserva} tabIndex={-1} className="checkout-resultado-titulo-reserva">
              {t(reserva.tituloKey)}
            </h1>
            <p className="success-msg">{reserva.mensaje || t(reserva.respaldoKey)}</p>
            <div className="checkout-resultado-acciones">
              {reservasActivas() && (
                <Link to="/cuenta?tab=reservas" className="checkout-btn-solid">{t('checkoutResult.verReservas')}</Link>
              )}
              <Link to="/catalogo" className="checkout-btn-solid">{t('checkoutResult.volverTienda')}</Link>
            </div>
          </>
        )}

        {estado === 'error' && (
          <>
            <div className="error-icon">!</div>
            <h1>{t('checkoutResult.errorTitulo')}</h1>
            <p className="success-msg">{mensajeError}</p>
            <p className="success-msg">{t('checkoutResult.errorNota')}</p>
            <div className="checkout-resultado-acciones">
              {reservasActivas() && (
                <Link to="/cuenta?tab=reservas" className="checkout-btn-solid">{t('checkoutResult.verReservas')}</Link>
              )}
              <Link to="/contacto" className="checkout-btn-solid">{t('checkoutResult.escribenos')}</Link>
              <Link to="/catalogo" className="checkout-btn-solid">{t('checkoutResult.volverTienda')}</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CheckoutExito;
