import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { suscribirNewsletter } from '../services/api';
import { trackEvent } from '../utils/analytics';
import EnlaceComoLlegar from './EnlaceComoLlegar';
import '../styles/HeaderFooter.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Footer = () => {
  const { user } = useContext(AuthContext);
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [estado, setEstado] = useState({ tipo: 'idle', texto: '' });

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    const limpio = email.trim();
    if (!EMAIL_REGEX.test(limpio)) {
      setEstado({ tipo: 'error', texto: 'Introduce un correo electrónico válido.' });
      return;
    }

    setEstado({ tipo: 'sending', texto: '' });
    const res = await suscribirNewsletter(limpio, honeypot);
    if (res?.error) {
      setEstado({ tipo: 'error', texto: res.error });
      return;
    }

    setEmail('');
    setHoneypot('');
    setEstado({
      tipo: 'success',
      texto: res?.message || '¡Gracias por suscribirte!'
    });
    trackEvent('newsletter_signup');
  };

  return (
    <footer className="kave-footer">
      <div className="footer-top">
        <div className="footer-newsletter">
          <h2>Únete a nuestra newsletter</h2>
          <p>Y recibe nuestras novedades y tendencias de diseño.</p>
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
              placeholder="Tu email"
              aria-label="Correo electrónico para la newsletter"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={estado.tipo === 'sending'}
              required
            />
            <button type="submit" disabled={estado.tipo === 'sending'}>
              {estado.tipo === 'sending' ? 'Enviando...' : 'Suscribirme'}
            </button>
          </form>
          {estado.texto && (
            <p
              className={`newsletter-feedback newsletter-feedback--${estado.tipo}`}
              role={estado.tipo === 'error' ? 'alert' : 'status'}
            >
              {estado.texto}
            </p>
          )}

          {/* DIRECCIÓN FÍSICA */}
          <div className="footer-address">
            <p className="footer-address-label">Visítanos</p>
            <address className="footer-address-text">
              Carrer del Plom, 32-34, interior<br />
              08038 Barcelona
            </address>
            <EnlaceComoLlegar className="footer-como-llegar" />
          </div>
        </div>

        <div className="footer-links">
          <div className="footer-column">
            <h2>Nosotros</h2>
            <Link to="/sobre-nosotros">La marca</Link>
            <Link to="/sostenibilidad">Sostenibilidad</Link>
            <Link to="/legal">Aviso Legal</Link>
            <Link to="/privacidad">Privacidad</Link>
            <Link to="/terminos">Términos y Condiciones</Link>
          </div>
          <div className="footer-column">
            <h2>Contacto</h2>
            <Link to="/contacto">Contacto</Link>
            <a
              href="https://www.instagram.com/nave5bcn"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-instagram-link"
            >
              Instagram @nave5bcn
            </a>
          </div>
          <div className="footer-column">
            <h2>Cuenta</h2>
            {/* Siempre a /cuenta, con o sin sesión (H50): sin sesión, ProtectedRoute manda al login con esta
                ruta guardada y, al entrar, se vuelve a ella. Con /login directo se perdía y se acababa en la
                portada. */}
            <Link to="/cuenta">Mi cuenta</Link>
            <Link to="/cuenta?tab=pedidos">Mis pedidos</Link>
            {/* Solo al administrador (H30): antes salía también a quien no había iniciado sesión. */}
            {user?.rol === 'admin' && <Link to="/admin">Panel Admin</Link>}
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="payment-icons" aria-label="Métodos de pago aceptados">
          <span className="payment-badge" aria-label="Visa">
            <svg width="32" height="20" viewBox="0 0 32 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="30.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M9.5 14L7.2 6h2.1l1.3 5.3L12.1 6h2.1l-2.7 8H9.5zm5.7 0L16.4 6h1.9l-1.2 8h-1.9zm5.9.2c-1.1 0-1.9-.3-2.4-.7l.4-1.5c.5.3 1.2.6 1.9.6.6 0 1-.2 1-.6 0-.4-.3-.6-1-.9-1.1-.4-1.7-1-1.7-1.9 0-1.2 1-2 2.5-2 .8 0 1.5.2 2 .4l-.4 1.5c-.4-.2-.9-.4-1.6-.4-.6 0-.9.2-.9.5 0 .3.3.5 1.1.8 1.1.4 1.7 1 1.7 1.9 0 1.4-1.1 2.3-2.6 2.3zm5.2-.2l-.3-1.4h-2l-.4 1.4h-1.9l2.6-8h1.8l2.1 8h-1.9zm-1.9-3h1.3l-.6-2.8-.7 2.8z" fill="currentColor" />
            </svg>
          </span>
          <span className="payment-badge" aria-label="Mastercard">
            <svg width="32" height="20" viewBox="0 0 32 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="30.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <circle cx="13" cy="10" r="4.5" fill="currentColor" fillOpacity="0.45" />
              <circle cx="19" cy="10" r="4.5" fill="currentColor" fillOpacity="0.75" />
            </svg>
          </span>
          <span className="payment-badge" aria-label="Apple Pay">
            <svg width="38" height="20" viewBox="0 0 38 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="36.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M11.6 7.4c.3-.4.6-.9.5-1.5-.5 0-1.1.3-1.4.8-.3.4-.6.9-.5 1.4.5.1 1.1-.2 1.4-.7zm.5.9c-.8 0-1.4.4-1.8.4-.4 0-1-.4-1.6-.4-.8 0-1.6.5-2 1.2-.9 1.5-.2 3.7.6 4.9.4.6.9 1.2 1.5 1.2.6 0 .8-.4 1.6-.4.7 0 .9.4 1.6.4.7 0 1.1-.6 1.5-1.2.5-.7.7-1.4.7-1.4-.1 0-1.3-.5-1.3-2 0-1.2 1-1.8 1-1.9-.6-.8-1.4-.8-1.8-.8z" fill="currentColor" />
              <text x="16.5" y="13.2" fill="currentColor" fontSize="6.8" fontWeight="600" fontFamily="sans-serif">Pay</text>
            </svg>
          </span>
          <span className="payment-badge" aria-label="Pago seguro con Stripe">
            <svg width="42" height="20" viewBox="0 0 42 20" fill="none" aria-hidden="true">
              <rect x="0.75" y="0.75" width="40.5" height="18.5" rx="3" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
              <path d="M9.5 7.7v-.8a2 2 0 1 1 4 0v.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              <rect x="8.2" y="7.7" width="6.6" height="5.3" rx="1" stroke="currentColor" strokeWidth="1.2" />
              <text x="17" y="12.5" fill="currentColor" fontSize="6.4" fontWeight="600" fontFamily="sans-serif">Stripe</text>
            </svg>
          </span>
        </div>
        <div className="copyright">
          © 2026 Nave 5 Barcelona. Todos los derechos reservados.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
