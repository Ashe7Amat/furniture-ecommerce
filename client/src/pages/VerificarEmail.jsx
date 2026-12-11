import { useContext, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { useIdioma } from '../context/LanguageContext';
import { verificarEmail, reenviarVerificacion } from '../services/api';
import '../styles/CheckoutResultado.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

export default function VerificarEmail() {
  const { t } = useIdioma();
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('verify.seoTitle'), noindex: true });
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { user, actualizarUsuario, logout } = useContext(AuthContext);
  const { showToast } = useContext(ToastContext);
  const [estado, setEstado] = useState(token ? 'pendiente' : 'error'); // pendiente, enviando, ok, error
  const [mensajeError, setMensajeError] = useState(() => t('verify.noValido'));
  const [resultado, setResultado] = useState(null);
  const [reenviando, setReenviando] = useState(false);

  const confirmar = async () => {
    setEstado('enviando');
    const res = await verificarEmail(token);
    if (res.error) {
      setMensajeError(res.error);
      setEstado('error');
      return;
    }
    setResultado(res);
    setEstado('ok');
    if (res.sesionCerrada) {
      // Tras un cambio de email, el servidor ha cerrado todas las sesiones de la cuenta (H21).
      if (user) await logout();
    } else if (user && res.user && user.email === res.user.email) {
      actualizarUsuario(res.user);
    }
  };

  const pedirOtro = async () => {
    setReenviando(true);
    const res = await reenviarVerificacion();
    setReenviando(false);
    if (res.error) showToast(res.error, 'error');
    else showToast(t('verify.otroCorreoToast'), 'success');
  };

  return (
    <div className="checkout-resultado-page">
      <div className="checkout-resultado-box">
        {(estado === 'pendiente' || estado === 'enviando') && (
          <>
            <h1>{t('verify.tituloPendiente')}</h1>
            <p className="success-msg">
              {t('verify.subPendiente')}
            </p>
            <button
              type="button"
              className="checkout-btn-solid"
              onClick={confirmar}
              disabled={estado === 'enviando'}
            >
              {estado === 'enviando' ? t('verify.confirmando') : t('verify.confirmarBtn')}
            </button>
          </>
        )}

        {estado === 'ok' && resultado?.sesionCerrada && (
          <>
            <div className="success-icon">✓</div>
            <h1>{t('verify.tituloCambiado')}</h1>
            <p className="success-msg">
              {t('verify.subCambiado', { email: resultado.user.email })}
            </p>
            <Link to="/login" className="checkout-btn-solid">{t('verify.iniciarSesion')}</Link>
          </>
        )}

        {estado === 'ok' && !resultado?.sesionCerrada && (
          <>
            <div className="success-icon">✓</div>
            <h1>{t('verify.tituloActiva')}</h1>
            <p className="success-msg">
              {t('verify.subActiva')}
            </p>
            <Link to={user ? '/cuenta?tab=pedidos' : '/login'} className="checkout-btn-solid">
              {user ? t('verify.irMiCuenta') : t('verify.iniciarSesion')}
            </Link>
          </>
        )}

        {estado === 'error' && (
          <>
            <div className="error-icon">!</div>
            <h1>{t('verify.tituloError')}</h1>
            <p className="success-msg">{mensajeError}</p>
            {user ? (
              <button
                type="button"
                className="checkout-btn-solid"
                onClick={pedirOtro}
                disabled={reenviando}
              >
                {reenviando ? t('verify.enviando') : t('verify.enviarOtro')}
              </button>
            ) : (
              <p className="success-msg">{t('verify.iniciaParaOtro')}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
