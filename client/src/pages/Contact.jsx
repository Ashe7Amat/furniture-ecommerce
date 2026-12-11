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
  const fechaMinima = obtenerFechaHoy();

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
    <InfoPageLayout eyebrow={t('contactPage.eyebrow')} title={t('contactPage.title')} tagline={t('contactPage.tagline')} wide>
      <div className="contact-grid">
        <div className="contact-details">
          <div className="contact-detail-block">
            <h2>{t('contactPage.almacen')}</h2>
            <p>
              {BRAND.contacto.direccion}<br />
              {`${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}
            </p>
            <p className="contact-detail-note">{t('contactPage.accesoNota')}</p>
            <EnlaceComoLlegar className="contact-como-llegar" />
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
    </InfoPageLayout>
  );
};

export default Contact;
