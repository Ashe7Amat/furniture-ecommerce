import { useState, useContext } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { ToastContext } from '../context/ToastContext';
import { useIdioma } from '../context/LanguageContext';
import { restablecerPassword } from '../services/api';
import { EyeIcon, EyeOffIcon } from '../components/EyeIcons';
import '../styles/Login.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

const ResetPassword = () => {
  const { t } = useIdioma();
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('reset.seoTitle'), noindex: true });
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { showToast } = useContext(ToastContext);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [mostrarConfirmPassword, setMostrarConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!token) {
      return setError(t('reset.errSinToken'));
    }

    if (newPassword.length < 8) {
      return setError(t('reset.errMinLongitud'));
    }

    if (newPassword !== confirmPassword) {
      return setError(t('reset.errNoCoinciden'));
    }

    setLoading(true);
    const res = await restablecerPassword(token, newPassword);
    setLoading(false);

    if (res?.error) {
      setError(res.error);
    } else {
      showToast(t('reset.exitoToast'), 'success');
      navigate('/login');
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>{t('reset.titulo')}</h1>
        <p>{t('reset.subtitulo')}</p>

        {!token ? (
          <div className="reset-password-missing-token">
            <p className="error-msg">{t('reset.enlaceInvalido')}</p>
            <div className="login-toggle-link">
              <Link to="/login" className="text-btn">
                {t('reset.volverLogin')}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="input-group password-group">
              <input
                type={mostrarPassword ? 'text' : 'password'}
                placeholder={t('reset.nuevaPlaceholder')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setMostrarPassword((prev) => !prev)}
                aria-label={mostrarPassword ? t('reset.ocultar') : t('reset.mostrar')}
                tabIndex={0}
              >
                {mostrarPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            <div className="input-group password-group">
              <input
                type={mostrarConfirmPassword ? 'text' : 'password'}
                placeholder={t('reset.confirmarPlaceholder')}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setMostrarConfirmPassword((prev) => !prev)}
                aria-label={mostrarConfirmPassword ? t('reset.ocultarConfirmar') : t('reset.mostrarConfirmar')}
                tabIndex={0}
              >
                {mostrarConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            {error && <p className="error-msg">{error}</p>}

            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? t('reset.guardando') : t('reset.restablecer')}
            </button>

            <div className="login-toggle-link">
              <Link to="/login" className="text-btn">
                {t('reset.cancelarVolver')}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
