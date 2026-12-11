import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import InfoPageLayout from '../components/InfoPageLayout';
import EnlaceComoLlegar from '../components/EnlaceComoLlegar';
import { enviarContacto } from '../services/api';
import { mensajeSobrePieza } from '../utils/preguntarPorPieza';
import { BRAND } from '../theme/brand.config';
import './Contact.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FRANJAS_HORARIAS = ['Mañana (10:00 - 14:00)', 'Tarde (16:00 - 19:00)'];

const obtenerFechaHoy = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

const Contact = () => {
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
      return 'Indica tu nombre.';
    }
    if (!EMAIL_REGEX.test(formData.email)) {
      return 'Indica un correo electrónico válido.';
    }
    if (tipoConsulta === 'cita' && !fechaCita) {
      return 'Indica una fecha preferida para la cita.';
    }
    if (formData.mensaje.trim().length < 10) {
      return 'Cuéntanos un poco más — el mensaje debe tener al menos 10 caracteres.';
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
        ? `[Cita previa en almacén: ${fechaCita} · ${franjaCita}]\n${formData.mensaje}`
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
    <InfoPageLayout eyebrow="Contacto" title="Conecta con Nosotros" tagline="Visítanos o escríbenos" wide>
      <div className="contact-grid">
        <div className="contact-details">
          <div className="contact-detail-block">
            <h2>El Almacén</h2>
            <p>
              {BRAND.contacto.direccion}<br />
              {`${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}
            </p>
            <p className="contact-detail-note">*Acceso por el callejón interior privado.</p>
            <EnlaceComoLlegar className="contact-como-llegar" />
          </div>

          <div className="contact-detail-block">
            <h2>Horario de Visitas</h2>
            <p>
              De lunes a viernes<br />
              Bajo cita previa personalizada
            </p>
          </div>

          <div className="contact-detail-block">
            <h2>Correo Electrónico</h2>
            <a href={`mailto:${BRAND.contacto.email}`} className="contact-email-link">
              {BRAND.contacto.email}
            </a>
          </div>
        </div>

        <div className="contact-form-card">
          <h2>Escríbenos tu idea</h2>

          <form onSubmit={handleSubmit} className="contact-form">
            <div className="contact-type-toggle" role="group" aria-label="Tipo de contacto">
              <button
                type="button"
                className={`contact-type-btn${tipoConsulta === 'consulta' ? ' is-active' : ''}`}
                aria-pressed={tipoConsulta === 'consulta'}
                onClick={() => setTipoConsulta('consulta')}
              >
                Consulta general
              </button>
              <button
                type="button"
                className={`contact-type-btn${tipoConsulta === 'cita' ? ' is-active' : ''}`}
                aria-pressed={tipoConsulta === 'cita'}
                onClick={() => setTipoConsulta('cita')}
              >
                Pedir cita en el almacén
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
              <label htmlFor="contacto-nombre">Nombre:</label>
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
              <label htmlFor="contacto-email">Email:</label>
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
                  <label htmlFor="contacto-fecha">Fecha preferida:</label>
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
                  <label htmlFor="contacto-franja">Franja horaria:</label>
                  <select
                    id="contacto-franja"
                    value={franjaCita}
                    onChange={(e) => setFranjaCita(e.target.value)}
                  >
                    {FRANJAS_HORARIAS.map((franja) => (
                      <option key={franja} value={franja}>{franja}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="contact-field">
              <label htmlFor="contacto-mensaje">Mensaje:</label>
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
              {status === 'sending' ? 'Enviando…' : 'Enviar Mensaje'}
            </button>
          </form>

          {status === 'sent' && (
            <div className="contact-success-msg">
              ✓ ¡Mensaje enviado con éxito! Te responderemos en menos de 24 horas.
            </div>
          )}
        </div>
      </div>
    </InfoPageLayout>
  );
};

export default Contact;
