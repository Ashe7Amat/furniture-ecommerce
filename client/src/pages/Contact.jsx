import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import InfoPageLayout from '../components/InfoPageLayout';
import EnlaceComoLlegar from '../components/EnlaceComoLlegar';
import { useIdioma } from '../context/LanguageContext';
import { enviarContacto } from '../services/api';
import { mensajeSobrePieza } from '../utils/preguntarPorPieza';
import { BRAND } from '../theme/brand.config';
import { traducir } from '../i18n/traducciones';
import './Contact.css';

const FAQ_NUMEROS = [1, 2, 3, 4, 5, 6, 7];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// El valor (y el texto que recibe el equipo) va siempre en español; solo la etiqueta se traduce.
const FRANJAS = [
  { clave: 'contactPage.franjaManana', valor: traducir('es', 'contactPage.franjaManana') },
  { clave: 'contactPage.franjaTarde', valor: traducir('es', 'contactPage.franjaTarde') }
];
const FRANJAS_HORARIAS = FRANJAS.map((f) => f.valor);

const obtenerFechaHoy = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

const Contact = () => {
  const { t } = useIdioma();
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [errorMsg, setErrorMsg] = useState('');
  // C3: desde "Preguntar por esta pieza" se llega con ?pieza=…&ref=…, y el mensaje empieza escrito.
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState(() => ({ nombre: '', email: '', mensaje: mensajeSobrePieza(searchParams), web: '' }));
  const [tipoConsulta, setTipoConsulta] = useState('consulta'); // consulta | cita
  const [fechaCita, setFechaCita] = useState('');
  const [franjaCita, setFranjaCita] = useState(FRANJAS_HORARIAS[0]);
  const [faqAbierta, setFaqAbierta] = useState('faq-1');
  const fechaMinima = obtenerFechaHoy();

  const faqItems = FAQ_NUMEROS.map((n) => ({
    id: `faq-${n}`,
    question: t(`contactPage.faq${n}Q`),
    answer: t(`contactPage.faq${n}A`)
  }));

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer
      }
    }))
  };

  const validar = () => {
    if (!formData.nombre.trim() || formData.nombre.trim().length < 2) {
      return t('contactPage.errNombre');
    }
    if (!EMAIL_REGEX.test(formData.email)) {
      return t('contactPage.errEmail');
    }
    if (tipoConsulta === 'cita' && !fechaCita) {
      return t('contactPage.errFecha');
    }
    if (formData.mensaje.trim().length < 10) {
      return t('contactPage.errMensaje');
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const error = validar();
    if (error) {
      setStatus('error');
      setErrorMsg(error);
      return;
    }

    const mensajeFinal =
      tipoConsulta === 'cita'
        ? `${traducir('es', 'contactPage.citaPrefijo', { fecha: fechaCita, franja: franjaCita })}\n${formData.mensaje}`
        : formData.mensaje;

    setStatus('sending');
    const res = await enviarContacto({ ...formData, mensaje: mensajeFinal });
    if (res.error) {
      setStatus('error');
      setErrorMsg(res.error);
      return;
    }

    setStatus('sent');
    setFormData({ nombre: '', email: '', mensaje: '', web: '' });
    setTipoConsulta('consulta');
    setFechaCita('');
    setFranjaCita(FRANJAS_HORARIAS[0]);
    setTimeout(() => setStatus('idle'), 6000);
  };

  return (
    <InfoPageLayout
      eyebrow={t('contactPage.eyebrow')}
      title={t('contactPage.title')}
      tagline={t('contactPage.tagline')}
      wide
      jsonLd={faqJsonLd}
    >
      <div className="contact-grid">
        <div className="contact-details">
          <div className="contact-detail-block">
            <h2>{t('contactPage.almacen')}</h2>
            <p>
              {BRAND.contacto.direccion}<br />
              {`${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}
            </p>
            <p className="contact-detail-note">{t('contactPage.accesoNota')}</p>
          </div>

          <div className="contact-detail-block">
            <h2>{t('contactPage.horario')}</h2>
            <p>
              {t('contactPage.lunesViernes')}<br />
              {t('contactPage.citaPrevia')}
            </p>
          </div>

          <div className="contact-detail-block">
            <h2>{t('contactPage.email')}</h2>
            <a href={`mailto:${BRAND.contacto.email}`} className="contact-email-link">
              {BRAND.contacto.email}
            </a>
          </div>
        </div>

        <div className="contact-form-card">
          <h2>{t('contactPage.escribenos')}</h2>

          <form onSubmit={handleSubmit} className="contact-form">
            <div className="contact-type-toggle" role="group" aria-label={t('contactPage.tipoAria')}>
              <button
                type="button"
                className={`contact-type-btn${tipoConsulta === 'consulta' ? ' is-active' : ''}`}
                aria-pressed={tipoConsulta === 'consulta'}
                onClick={() => setTipoConsulta('consulta')}
              >
                {t('contactPage.tipoConsulta')}
              </button>
              <button
                type="button"
                className={`contact-type-btn${tipoConsulta === 'cita' ? ' is-active' : ''}`}
                aria-pressed={tipoConsulta === 'cita'}
                onClick={() => setTipoConsulta('cita')}
              >
                {t('contactPage.tipoCita')}
              </button>
            </div>

            {/* Honeypot anti-spam: oculto para personas, visible para bots que rellenan todo */}
            <input
              type="text"
              name="web"
              value={formData.web}
              onChange={(e) => setFormData({ ...formData, web: e.target.value })}
              autoComplete="off"
              tabIndex={-1}
              aria-hidden="true"
              className="contact-honeypot"
            />

            <div className="contact-field">
              <label htmlFor="contacto-nombre">{t('contactPage.nombreLabel')}</label>
              <input
                id="contacto-nombre"
                autoComplete="name"
                type="text"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                required
              />
            </div>

            <div className="contact-field">
              <label htmlFor="contacto-email">{t('contactPage.emailLabel')}</label>
              <input
                id="contacto-email"
                autoComplete="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            {tipoConsulta === 'cita' && (
              <div className="contact-appointment-fields">
                <div className="contact-field">
                  <label htmlFor="contacto-fecha">{t('contactPage.fechaCita')}</label>
                  <input
                    id="contacto-fecha"
                    type="date"
                    min={fechaMinima}
                    value={fechaCita}
                    onChange={(e) => setFechaCita(e.target.value)}
                    required
                  />
                </div>

                <div className="contact-field">
                  <label htmlFor="contacto-franja">{t('contactPage.franjaCita')}</label>
                  <select
                    id="contacto-franja"
                    value={franjaCita}
                    onChange={(e) => setFranjaCita(e.target.value)}
                  >
                    {FRANJAS.map((franja) => (
                      <option key={franja.valor} value={franja.valor}>{t(franja.clave)}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="contact-field">
              <label htmlFor="contacto-mensaje">{t('contactPage.mensajeLabel')}</label>
              <textarea
                id="contacto-mensaje"
                value={formData.mensaje}
                onChange={(e) => setFormData({ ...formData, mensaje: e.target.value })}
                required
                rows="4"
              />
            </div>

            {status === 'error' && <p className="contact-error-msg">{errorMsg}</p>}

            <button type="submit" className="contact-submit-btn" disabled={status === 'sending'}>
              {status === 'sending' ? t('contactPage.enviando') : t('contactPage.enviar')}
            </button>
          </form>

          {status === 'sent' && (
            <div className="contact-success-msg">
              {t('contactPage.exito')}
            </div>
          )}
        </div>
      </div>

      <section className="contact-showroom-card" aria-labelledby="contact-showroom-titulo">
        <div className="contact-showroom-media">
          <picture>
            <source media="(max-width: 767.98px)" srcSet="/img/hero-showroom-800.webp" />
            <img
              src="/img/hero-showroom.webp"
              alt={t('contactPage.showroomAlt')}
              loading="lazy"
              decoding="async"
              className="contact-showroom-img"
            />
          </picture>
        </div>

        <div className="contact-showroom-body">
          <h2 id="contact-showroom-titulo">{t('contactPage.showroomTitulo')}</h2>
          <p className="contact-showroom-address">
            {BRAND.contacto.direccion}<br />
            {`${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}
          </p>
          <p className="contact-showroom-hours">{t('contactPage.showroomHorarioDetalle')}</p>

          <div className="contact-showroom-map-card">
            <div className="contact-showroom-map-pin" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z" />
                <circle cx="12" cy="9.5" r="2.5" />
              </svg>
            </div>
            <div className="contact-showroom-map-info">
              <h3>{t('contactPage.showroomMapaTitulo')}</h3>
              <p className="contact-showroom-map-street">
                {`${BRAND.contacto.calle} · ${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}
              </p>
              <p className="contact-showroom-map-note">{t('contactPage.showroomMapaNota')}</p>
            </div>
          </div>

          <div className="contact-showroom-actions">
            <EnlaceComoLlegar className="contact-como-llegar" />
          </div>
        </div>
      </section>

      <section className="contact-faq-section" aria-labelledby="contact-faq-titulo">
        <div className="contact-faq-head">
          <span className="contact-faq-eyebrow">{t('contactPage.faqEyebrow')}</span>
          <h2 id="contact-faq-titulo">{t('contactPage.faqTitulo')}</h2>
        </div>

        <div className="contact-faq-list">
          {faqItems.map((item) => {
            const isOpen = faqAbierta === item.id;
            const btnId = `${item.id}-btn`;
            const panelId = `${item.id}-panel`;
            return (
              <div key={item.id} className={`contact-faq-item${isOpen ? ' is-open' : ''}`}>
                <h3 className="contact-faq-question">
                  <button
                    type="button"
                    id={btnId}
                    className="contact-faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setFaqAbierta(isOpen ? null : item.id)}
                  >
                    <span>{item.question}</span>
                    <span className="contact-faq-icon" aria-hidden="true">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className="contact-faq-panel"
                  hidden={!isOpen}
                >
                  <p>{item.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </InfoPageLayout>
  );
};

export default Contact;
