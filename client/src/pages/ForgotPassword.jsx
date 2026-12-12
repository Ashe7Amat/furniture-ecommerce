import { useState } from 'react';
import { Link } from 'react-router-dom';
import { solicitarRecuperacionPassword } from '../services/api';
import { useIdioma } from '../context/LanguageContext';
import '../styles/Login.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

const ForgotPassword = () => {
  const { lang, t } = useIdioma();
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('forgot.seoTitle'), noindex: true });
  const [email, setEmail] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMensaje('');

    if (!email) {
      return setError(t('forgot.errEmail'));
    }

    setLoading(true);
    const res = await solicitarRecuperacionPassword(email);
    setLoading(false);

    if (res?.error) {
      setError(res.error);
    } else {
      setMensaje(lang === 'es' ? (res?.message || t('forgot.respaldo')) : t('forgot.respaldo'));
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>{t('forgot.titulo')}</h1>
        <p>{t('forgot.subtitulo')}</p>

        {mensaje ? (
          <div className="forgot-password-success">
            <p className="success-msg">{mensaje}</p>
            <div className="login-toggle-link">
              <Link to="/login" className="text-btn">
                {t('forgot.volverLogin')}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <input
                type="email"
                placeholder={t('forgot.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {error && <p className="error-msg">{error}</p>}

            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? t('forgot.enviando') : t('forgot.enviar')}
            </button>

            <div className="login-toggle-link">
              <Link to="/login" className="text-btn">
                {t('forgot.volverLogin')}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword;
