import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useIdioma } from '../context/LanguageContext';
import { suscribirNewsletter } from '../services/api';
import { trackEvent } from '../utils/analytics';
import EnlaceComoLlegar from './EnlaceComoLlegar';
import '../styles/HeaderFooter.css';
import { BRAND } from '../theme/brand.config';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Footer = () => {
  const { user } = useContext(AuthContext);
  const { lang, t } = useIdioma();
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [estado, setEstado] = useState({ tipo: 'idle', clave: '', textoEs: '' });

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    const limpio = email.trim();
    if (!EMAIL_REGEX.test(limpio)) {
      setEstado({ tipo: 'error', clave: 'footer.emailInvalido', textoEs: '' });
      return;
    }

    setEstado({ tipo: 'sending', clave: '', textoEs: '' });
    const res = await suscribirNewsletter(limpio, honeypot);
    if (res?.error) {
      setEstado({ tipo: 'error', clave: 'footer.errorSuscripcion', textoEs: res.error });
      return;
    }

    setEmail('');
    setHoneypot('');
    setEstado({
      tipo: 'success',
      clave: res?.yaSuscrito ? 'footer.yaSuscrito' : 'footer.graciasSuscripcion',
      textoEs: ''
    });
    trackEvent('newsletter_signup');
  };

  const feedbackTexto = estado.clave
    ? lang === 'es' && estado.textoEs
      ? estado.textoEs
      : t(estado.clave)
    : '';

  return (
    <footer className="kave-footer">
      <div className="footer-brand-band">
        <div className="footer-brand-block">
          <span className="footer-brand-eyebrow">{BRAND.eslogan}</span>
          <p className="footer-brand-name">{BRAND.nombre}</p>
          <p className="footer-brand-city">{`${BRAND.contacto.ciudad} · ${BRAND.contacto.codigoPostal}`}</p>
        </div>

        <div className="footer-newsletter">
          <h2>{t('footer.newsletterTitulo')}</h2>
          <p>{t('footer.newsletterSubtitulo')}</p>
          <form className="newsletter-form" onSubmit={handleNewsletterSubmit} noValidate>
            <input
              type="text"
              name="web"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              autoComplete="off"
              tabIndex={-1}
              aria-hidden="true"
              className="newsletter-honeypot"
            />
            <input
              type="email"
              placeholder={t('footer.emailPlaceholder')}
              aria-label={t('footer.emailAria')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={estado.tipo === 'sending'}
              required
            />
            <button type="submit" disabled={estado.tipo === 'sending'}>
              {estado.tipo === 'sending' ? t('footer.enviando') : t('footer.suscribirme')}
            </button>
          </form>
          <p className="newsletter-privacidad">
            {t('footer.privacidadPrefijo')} <Link to="/privacidad">{t('footer.politicaPrivacidad')}</Link>.
          </p>
          {feedbackTexto && (
            <p
              className={`newsletter-feedback newsletter-feedback--${estado.tipo}`}
              role={estado.tipo === 'error' ? 'alert' : 'status'}
            >
              {feedbackTexto}
            </p>
          )}
        </div>
      </div>

      <div className="footer-top">
        <div className="footer-links">
          <div className="footer-column footer-column--showroom">
            <h2>{t('footer.visitanos')}</h2>
            <address className="footer-address-text">
              {BRAND.contacto.direccion}<br />
              {`${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}
            </address>
            <p className="footer-showroom-hours">{t('footer.horarioShowroom')}</p>
            <Link to="/contacto">{t('footer.pedirCita')}</Link>
            <EnlaceComoLlegar className="footer-como-llegar" />
          </div>
          <div className="footer-column">
            <h2>{t('footer.nosotros')}</h2>
            <Link to="/sobre-nosotros">{t('footer.laMarca')}</Link>
            <Link to="/alquiler-rodajes">{t('footer.alquilerRodajes')}</Link>
            <Link to="/sostenibilidad">{t('footer.sostenibilidad')}</Link>
            <Link to="/legal">{t('footer.avisoLegal')}</Link>
            <Link to="/privacidad">{t('footer.privacidad')}</Link>
            <Link to="/terminos">{t('footer.terminos')}</Link>
          </div>
          <div className="footer-column">
            <h2>{t('footer.contacto')}</h2>
            <Link to="/contacto">{t('footer.contacto')}</Link>
            <a
              href={BRAND.redes.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-instagram-link"
            >
              {`Instagram @${BRAND.redes.instagramUsuario}`}
            </a>
          </div>
          <div className="footer-column">
            <h2>{t('footer.cuenta')}</h2>
            {/* Siempre a /cuenta, con o sin sesión (H50): sin sesión, ProtectedRoute manda al login con esta
                ruta guardada y, al entrar, se vuelve a ella. Con /login directo se perdía y se acababa en la
                portada. */}
            <Link to="/cuenta">{t('footer.miCuenta')}</Link>
            <Link to="/cuenta?tab=pedidos">{t('footer.misPedidos')}</Link>
            {/* Solo al administrador (H30): antes salía también a quien no había iniciado sesión. */}
            {user?.rol === 'admin' && <Link to="/admin">{t('footer.panelAdmin')}</Link>}
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        {/* Solo tarjeta (payment_method_types: ['card'] en el servidor), sin PayPal ni Apple Pay. */}
        <div className="payment-icons" aria-label={t('footer.metodosPagoAria')}>
          <span className="payment-badge" aria-label="Visa">
            <span className="sr-only">Visa</span>
            <svg width="32" height="20" viewBox="0 0 32 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="30.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M9.5 14L7.2 6h2.1l1.3 5.3L12.1 6h2.1l-2.7 8H9.5zm5.7 0L16.4 6h1.9l-1.2 8h-1.9zm5.9.2c-1.1 0-1.9-.3-2.4-.7l.4-1.5c.5.3 1.2.6 1.9.6.6 0 1-.2 1-.6 0-.4-.3-.6-1-.9-1.1-.4-1.7-1-1.7-1.9 0-1.2 1-2 2.5-2 .8 0 1.5.2 2 .4l-.4 1.5c-.4-.2-.9-.4-1.6-.4-.6 0-.9.2-.9.5 0 .3.3.5 1.1.8 1.1.4 1.7 1 1.7 1.9 0 1.4-1.1 2.3-2.6 2.3zm5.2-.2l-.3-1.4h-2l-.4 1.4h-1.9l2.6-8h1.8l2.1 8h-1.9zm-1.9-3h1.3l-.6-2.8-.7 2.8z" fill="currentColor" />
            </svg>
          </span>
          <span className="payment-badge" aria-label="Mastercard">
            <span className="sr-only">Mastercard</span>
            <svg width="32" height="20" viewBox="0 0 32 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="30.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <circle cx="13" cy="10" r="4.5" fill="currentColor" fillOpacity="0.45" />
              <circle cx="19" cy="10" r="4.5" fill="currentColor" fillOpacity="0.75" />
            </svg>
          </span>
          <span className="payment-badge" aria-label={t('footer.pagoSeguroStripe')}>
            <span className="sr-only">Stripe</span>
            <svg width="42" height="20" viewBox="0 0 42 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="40.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M9.5 7.7v-.8a2 2 0 1 1 4 0v.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              <rect x="8.2" y="7.7" width="6.6" height="5.3" rx="1" stroke="currentColor" strokeWidth="1.2" />
              <text x="17" y="12.5" fill="currentColor" fontSize="6.4" fontWeight="600" fontFamily="sans-serif">Stripe</text>
            </svg>
          </span>
        </div>
        <div className="copyright">
          {t('footer.derechos')}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
