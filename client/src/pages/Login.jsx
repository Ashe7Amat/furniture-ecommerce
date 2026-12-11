import { useState, useContext, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { useIdioma } from '../context/LanguageContext';
import { loginUser, registerUser, loginConGoogle } from '../services/api';
import { rutaInterna } from '../utils/rutaInterna';
import { EyeIcon, EyeOffIcon } from '../components/EyeIcons';
import '../styles/Login.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const Login = () => {
  const { lang, t } = useIdioma();
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('login.seoTitle'), noindex: true });
  const [isRegister, setIsRegister] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const googleBtnRef = useRef(null);

  const { login } = useContext(AuthContext);
  const { showToast } = useContext(ToastContext);
  const navigate = useNavigate();
  const location = useLocation();
  // H45: tras iniciar sesión, de vuelta a la página que se pedía (la pone ProtectedRoute en el state) o,
  // si no hay ninguna o no es de esta web, a la portada. Con replace, "atrás" no vuelve al login.
  const irTrasEntrar = () => navigate(rutaInterna(location.state?.from), { replace: true });

  // Login real con Google: recibe el token verificado que devuelve el botón oficial
  // de Google y lo manda al servidor para que compruebe la firma y abra la sesión.
  const handleGoogleCredential = async (response) => {
    setGoogleLoading(true);
    const res = await loginConGoogle(response.credential);
    setGoogleLoading(false);

    if (res?.success) {
      login(res.user, res.token, res.refreshToken);
      showToast(t('login.holaToast', { nombre: res.user.nombre }), 'success');
      irTrasEntrar();
    } else {
      showToast(res?.error || t('login.errGoogle'), 'error');
    }
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleBtnRef.current) return;

    // El script de Google Identity Services se carga una sola vez para toda la app.
    const cargarBotonGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'left',
        locale: lang || 'es',
        width: Math.min(googleBtnRef.current.offsetWidth || 380, 400),
      });
    };

    const scriptExistente = document.getElementById('google-identity-script');
    if (scriptExistente && window.google?.accounts?.id) {
      cargarBotonGoogle();
      return;
    }

    const script = scriptExistente || document.createElement('script');
    script.id = 'google-identity-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = cargarBotonGoogle;
    if (!scriptExistente) document.body.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) return setError(t('login.errCampos'));

    if (isRegister) {
      if (!nombre) return setError(t('login.errNombre'));
      const res = await registerUser({ nombre, email, password });
      if (res.success) {
        login(res.user, res.token, res.refreshToken);
        showToast(t('login.cuentaCreadaToast', { nombre: res.user.nombre }), 'success');
        irTrasEntrar();
      } else {
        setError(res.error || t('login.errCrearCuenta'));
      }
    } else {
      const res = await loginUser(email, password);
      if (res.success) {
        login(res.user, res.token, res.refreshToken);
        showToast(t('login.holaDeNuevoToast', { nombre: res.user.nombre }), 'success');
        irTrasEntrar();
      } else {
        setError(res.error || t('login.errCredenciales'));
      }
    }
  };

  const toggleView = () => {
    setIsRegister(!isRegister);
    setError('');
    setEmail('');
    setPassword('');
    setNombre('');
    setMostrarPassword(false);
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>{isRegister ? t('login.tituloRegistro') : t('login.tituloAcceso')}</h1>
        <p>{isRegister ? t('login.subRegistro') : t('login.subAcceso')}</p>
        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="input-group">
              <input 
                type="text" 
                placeholder={t('login.nombrePlaceholder')} 
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </div>
          )}
          <div className="input-group">
            <input 
              type="email" 
              placeholder={t('login.emailPlaceholder')} 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="input-group password-group">
            <input 
              type={mostrarPassword ? 'text' : 'password'} 
              placeholder={t('login.passwordPlaceholder')} 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password-btn"
              onClick={() => setMostrarPassword((prev) => !prev)}
              aria-label={mostrarPassword ? t('login.ocultarPassword') : t('login.mostrarPassword')}
              tabIndex={0}
            >
              {mostrarPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="login-btn">
            {isRegister ? t('login.registrarme') : t('login.continuar')}
          </button>
          {!isRegister && (
            <div className="forgot-password-link">
              <Link to="/forgot-password" className="text-btn">
                {t('login.olvidaste')}
              </Link>
            </div>
          )}
        </form>

        <div className="login-toggle-link">
          <button type="button" onClick={toggleView} className="text-btn">
            {isRegister ? t('login.yaTienesCuenta') : t('login.noTienesCuenta')}
          </button>
        </div>

        <div className="login-divider">
          <span>{t('login.o')}</span>
        </div>

        {GOOGLE_CLIENT_ID ? (
          <div className="google-btn-wrap">
            {googleLoading && <p className="google-loading-text">{t('login.conectandoGoogle')}</p>}
            <div ref={googleBtnRef} className="google-btn-real" style={{ display: googleLoading ? 'none' : 'flex' }} />
          </div>
        ) : (
          <button className="google-btn" disabled>
            <span>{t('login.continuarGoogleNoConfig')}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default Login;
