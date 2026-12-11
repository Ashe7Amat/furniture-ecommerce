import { useState, useContext, useRef, useId } from 'react';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { useIdioma } from '../context/LanguageContext';
import { loginUser, registerUser } from '../services/api';
import useDialogoModal from '../utils/useDialogoModal';
import { EyeIcon, EyeOffIcon } from './EyeIcons';
import '../styles/AuthModal.css';
import { BRAND } from '../theme/brand.config';

const AuthModal = ({ isOpen, onClose, onSuccess, descripcion, textoEntrar }) => {
  const { login } = useContext(AuthContext);
  const { showToast } = useContext(ToastContext);
  const { t } = useIdioma();
  // H53: cada etiqueta va unida a su campo. useId, porque el modal puede convivir con otros formularios.
  const idCampos = useId();

  const descripcionMostrada = descripcion ?? t('auth.descripcionDefecto');
  const textoEntrarMostrado = textoEntrar ?? t('auth.textoEntrarDefecto');

  const [isRegister, setIsRegister] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const dialogoRef = useRef(null);
  // H55: foco dentro al abrir, Tab no se sale, Escape cierra y el foco vuelve al botón que lo abrió.
  useDialogoModal(isOpen, dialogoRef, () => handleClose());

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      return setError(t('auth.errorCampos'));
    }

    setLoading(true);
    try {
      if (isRegister) {
        if (!nombre) {
          setLoading(false);
          return setError(t('auth.errorNombre'));
        }
        const res = await registerUser({ nombre, email, password });
        if (res.success) {
          login(res.user, res.token, res.refreshToken);
          showToast(t('auth.bienvenidoToast', { nombre: res.user.nombre }), 'success');
          onSuccess();
          handleClose();
        } else {
          setError(res.error || t('auth.errorCrearCuenta'));
        }
      } else {
        const res = await loginUser(email, password);
        if (res.success) {
          login(res.user, res.token, res.refreshToken);
          showToast(t('auth.holaDeNuevoToast', { nombre: res.user.nombre }), 'success');
          onSuccess();
          handleClose();
        } else {
          setError(res.error || t('auth.errorCredenciales'));
        }
      }
    } catch (err) {
      console.error(err);
      setError(t('auth.errorServidor'));
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    onClose();
    // Restablecer estados con un delay de transición
    setTimeout(() => {
      setIsRegister(false);
      setNombre('');
      setEmail('');
      setPassword('');
      setMostrarPassword(false);
      setError('');
    }, 300);
  };

  const toggleMode = () => {
    setIsRegister(!isRegister);
    setError('');
    setNombre('');
    setEmail('');
    setPassword('');
    setMostrarPassword(false);
  };

  return (
    <div className="auth-overlay">
      {/* H55: se anuncia como diálogo modal, con el título visible ("Iniciar Sesión" o "Crear Cuenta") como nombre. */}
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-titulo"
        tabIndex={-1}
        ref={dialogoRef}
      >
        <button className="auth-close-btn" onClick={handleClose} aria-label={t('auth.cerrar')}>✕</button>
        
        <div className="auth-content">
          <div className="auth-logo-brand">
            <h2>{BRAND.nombre}</h2>
            <p className="auth-tagline">{BRAND.eslogan}</p>
          </div>

          <h3 id="auth-titulo">{isRegister ? t('auth.crearCuenta') : t('auth.iniciarSesion')}</h3>
          <p className="auth-sub-desc">
            {isRegister 
              ? t('auth.subRegistro') 
              : descripcionMostrada}
          </p>

          <form onSubmit={handleSubmit} className="auth-form">
            {isRegister && (
              <div className="auth-input-group">
                <label htmlFor={`${idCampos}-nombre`}>{t('auth.nombreCompleto')}</label>
                <input
                  id={`${idCampos}-nombre`}
                  type="text" 
                  placeholder={t('auth.nombrePlaceholder')} 
                  value={nombre} 
                  onChange={(e) => setNombre(e.target.value)} 
                  required
                />
              </div>
            )}

            <div className="auth-input-group">
              <label htmlFor={`${idCampos}-email`}>{t('auth.correoElectronico')}</label>
              <input
                id={`${idCampos}-email`}
                type="email" 
                placeholder={t('auth.correoPlaceholder')} 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                required
              />
            </div>

            <div className="auth-input-group">
              <label htmlFor={`${idCampos}-password`}>{t('auth.contrasena')}</label>
              <div className="auth-password-wrapper">
                <input
                  id={`${idCampos}-password`}
                  type={mostrarPassword ? 'text' : 'password'} 
                  placeholder="••••••••" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  required
                />
                <button
                  type="button"
                  className="auth-toggle-password-btn"
                  onClick={() => setMostrarPassword((prev) => !prev)}
                  aria-label={mostrarPassword ? t('auth.ocultarContrasena') : t('auth.mostrarContrasena')}
                  tabIndex={0}
                >
                  {mostrarPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>

            {error && <span className="auth-error-msg">{error}</span>}

            <button 
              type="submit" 
              className="auth-submit-btn" 
              disabled={loading}
            >
              {loading 
                ? t('auth.conectando') 
                : isRegister 
                  ? t('auth.crearMiCuenta') 
                  : textoEntrarMostrado}
            </button>
          </form>

          <div className="auth-toggle-link">
            <button type="button" onClick={toggleMode} className="auth-toggle-btn">
              {isRegister 
                ? t('auth.yaTienesCuenta') 
                : t('auth.noEresMiembro')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
