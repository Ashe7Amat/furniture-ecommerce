import { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { enviarContacto } from '../services/api';
import { trackEvent } from '../utils/analytics';
import { formatPrice } from '../utils/format';
import { esFecha, diasEntre, textoDias } from '../utils/reservas';
import useDialogoModal from '../utils/useDialogoModal';
import '../styles/PresupuestoRodajeModal.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const calcularResumenRodaje = (piezas = [], fechaInicio = '', fechaFin = '') => {
  const lista = Array.isArray(piezas) ? piezas : [];
  const conTarifa = lista.filter((p) => Number(p?.precio_alquiler_dia) > 0);
  const tarifaDiaria = conTarifa.reduce(
    (acc, p) => acc + Number(p.precio_alquiler_dia),
    0
  );
  const fechasValidas =
    esFecha(fechaInicio) && esFecha(fechaFin) && fechaFin >= fechaInicio;
  const dias = fechasValidas ? diasEntre(fechaInicio, fechaFin) + 1 : 0;
  const totalEstimado =
    dias > 0 && tarifaDiaria > 0 ? Math.round(tarifaDiaria * dias * 100) / 100 : null;

  return {
    totalPiezas: lista.length,
    piezasConTarifa: conTarifa.length,
    tarifaDiaria,
    dias,
    totalEstimado
  };
};

const formatearMensajeRodaje = ({
  nombre,
  email,
  productora,
  fechaInicio,
  fechaFin,
  notas,
  piezas,
  resumen
}) => {
  const lineasPiezas = (Array.isArray(piezas) ? piezas : []).map((p) => {
    const ref = p?.referencia ? ` [Ref. ${p.referencia}]` : '';
    const precio =
      Number(p?.precio_alquiler_dia) > 0
        ? `${formatPrice(p.precio_alquiler_dia)} €/día`
        : 'A consultar';
    return `- ${p?.nombre || 'Pieza'}${ref} — ${precio}`;
  });

  const textoFechas =
    resumen.dias > 0
      ? `Del ${fechaInicio} al ${fechaFin} (${textoDias(resumen.dias)})`
      : 'Por concretar';

  const textoTotal =
    resumen.totalEstimado !== null
      ? `${formatPrice(resumen.totalEstimado)} € (${textoDias(resumen.dias)})`
      : resumen.tarifaDiaria > 0
        ? `${formatPrice(resumen.tarifaDiaria)} €/día (según fechas finales)`
        : 'A consultar';

  return [
    'SOLICITUD DE PRESUPUESTO DE RODAJE',
    `Contacto: ${nombre.trim()} (${email.trim()})`,
    `Productora / Estudio: ${productora.trim() || 'No especificada'}`,
    `Fechas de rodaje: ${textoFechas}`,
    '',
    `Piezas seleccionadas (${resumen.totalPiezas}):`,
    ...lineasPiezas,
    '',
    `Total estimado alquiler: ${textoTotal}`,
    `Notas: ${notas.trim() || 'Ninguna'}`
  ]
    .join('\n')
    .slice(0, 5000);
};

const PresupuestoRodajeModal = ({ piezas = [], onClose }) => {
  const modalRef = useRef(null);
  const listaPiezas = useMemo(() => (Array.isArray(piezas) ? piezas : []), [piezas]);

  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    productora: '',
    fechaInicio: '',
    fechaFin: '',
    notas: '',
    web: ''
  });

  useDialogoModal(true, modalRef, onClose);

  const resumen = useMemo(
    () => calcularResumenRodaje(listaPiezas, formData.fechaInicio, formData.fechaFin),
    [listaPiezas, formData.fechaInicio, formData.fechaFin]
  );

  const validar = () => {
    if (listaPiezas.length === 0) {
      return 'No hay piezas seleccionadas para presupuestar.';
    }
    if (!formData.nombre.trim() || formData.nombre.trim().length < 2) {
      return 'Indica tu nombre.';
    }
    if (!EMAIL_REGEX.test(formData.email.trim())) {
      return 'Indica un correo electrónico válido.';
    }
    const tieneInicio = Boolean(formData.fechaInicio);
    const tieneFin = Boolean(formData.fechaFin);
    if (tieneInicio !== tieneFin) {
      return 'Indica tanto la fecha de inicio como la de fin del rodaje.';
    }
    if (tieneInicio && tieneFin && formData.fechaFin < formData.fechaInicio) {
      return 'La fecha de fin no puede ser anterior a la de inicio.';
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

    setStatus('sending');
    setErrorMsg('');

    const mensaje = formatearMensajeRodaje({
      ...formData,
      piezas: listaPiezas,
      resumen
    });

    const res = await enviarContacto({
      nombre: formData.nombre.trim(),
      email: formData.email.trim(),
      mensaje,
      web: formData.web
    });

    if (res.error) {
      setStatus('error');
      setErrorMsg(res.error);
      return;
    }

    setStatus('sent');
    trackEvent('solicitar_presupuesto_rodaje', {
      total_piezas: resumen.totalPiezas,
      dias: resumen.dias,
      total_estimado: resumen.totalEstimado || 0
    });
  };

  return createPortal(
    <div
      className="pr-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pr-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pr-card" ref={modalRef} tabIndex={-1}>
        <button
          type="button"
          className="pr-close-btn"
          onClick={onClose}
          aria-label="Cerrar ventana"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div className="pr-header">
          <span className="pr-eyebrow">Producción y rodajes</span>
          <h2 id="pr-title" className="pr-title">
            Presupuesto de rodaje
          </h2>
          <p className="pr-subtitle">
            {listaPiezas.length === 1
              ? '1 pieza seleccionada para tu producción.'
              : `${listaPiezas.length} piezas seleccionadas para tu producción.`}
          </p>
        </div>

        {status === 'sent' ? (
          <div className="pr-success" role="status">
            <div className="pr-success-icon">✓</div>
            <h3 className="pr-success-title">Solicitud enviada</h3>
            <p className="pr-success-desc">
              Hemos recibido tu solicitud de presupuesto para{' '}
              <strong>
                {listaPiezas.length} {listaPiezas.length === 1 ? 'pieza' : 'piezas'}
              </strong>
              . Te responderemos muy pronto con la disponibilidad y condiciones para el rodaje.
            </p>
            <button type="button" className="pr-btn pr-btn-primary" onClick={onClose}>
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pr-form" noValidate>
            {/* Honeypot anti-spam */}
            <input
              type="text"
              name="web"
              value={formData.web}
              onChange={(e) => setFormData({ ...formData, web: e.target.value })}
              autoComplete="off"
              tabIndex={-1}
              aria-hidden="true"
              className="pr-honeypot"
            />

            {listaPiezas.length > 0 && (
              <div className="pr-summary" aria-label="Resumen de piezas seleccionadas">
                <ul className="pr-pieces-list">
                  {listaPiezas.map((p) => (
                    <li key={p.id || p.nombre} className="pr-piece-item">
                      <span className="pr-piece-name">
                        {p.nombre}
                        {p.referencia && <span className="pr-piece-ref"> · Ref. {p.referencia}</span>}
                      </span>
                      <span className="pr-piece-price">
                        {Number(p.precio_alquiler_dia) > 0
                          ? `${formatPrice(p.precio_alquiler_dia)} €/día`
                          : 'A consultar'}
                      </span>
                    </li>
                  ))}
                </ul>

                {(resumen.dias > 0 || resumen.tarifaDiaria > 0) && (
                  <div className="pr-totals">
                    {resumen.dias > 0 && (
                      <div className="pr-total-row">
                        <span>Duración estimada</span>
                        <strong>{textoDias(resumen.dias)}</strong>
                      </div>
                    )}
                    {resumen.tarifaDiaria > 0 && (
                      <div className="pr-total-row">
                        <span>
                          Tarifa diaria ({resumen.piezasConTarifa}{' '}
                          {resumen.piezasConTarifa === 1 ? 'pieza' : 'piezas'})
                        </span>
                        <strong>{formatPrice(resumen.tarifaDiaria)} €/día</strong>
                      </div>
                    )}
                    {resumen.totalEstimado !== null && (
                      <div className="pr-total-row pr-total-row--highlight">
                        <span>Total estimado alquiler</span>
                        <strong>{formatPrice(resumen.totalEstimado)} €</strong>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="pr-row">
              <div className="pr-field">
                <label htmlFor="pr-nombre">Nombre completo</label>
                <input
                  id="pr-nombre"
                  type="text"
                  autoComplete="name"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  placeholder="Tu nombre y apellidos"
                  required
                />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-email">Correo electrónico</label>
                <input
                  id="pr-email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="produccion@estudio.es"
                  required
                />
              </div>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-productora">Productora / Estudio</label>
              <input
                id="pr-productora"
                type="text"
                value={formData.productora}
                onChange={(e) => setFormData({ ...formData, productora: e.target.value })}
                placeholder="Nombre de la productora, agencia o proyecto"
              />
            </div>

            <div className="pr-row">
              <div className="pr-field">
                <label htmlFor="pr-fecha-inicio">Fecha de inicio</label>
                <input
                  id="pr-fecha-inicio"
                  type="date"
                  value={formData.fechaInicio}
                  onChange={(e) => setFormData({ ...formData, fechaInicio: e.target.value })}
                />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-fecha-fin">Fecha de fin</label>
                <input
                  id="pr-fecha-fin"
                  type="date"
                  value={formData.fechaFin}
                  min={formData.fechaInicio || undefined}
                  onChange={(e) => setFormData({ ...formData, fechaFin: e.target.value })}
                />
              </div>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-notas">Notas del rodaje</label>
              <textarea
                id="pr-notas"
                rows="3"
                value={formData.notas}
                onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                placeholder="Localización, horarios de carga/descarga o necesidades especiales…"
              />
            </div>

            {status === 'error' && (
              <p className="pr-error" role="alert">
                {errorMsg}
              </p>
            )}

            <div className="pr-actions">
              <button
                type="submit"
                className="pr-btn pr-btn-primary"
                disabled={status === 'sending'}
              >
                {status === 'sending' ? 'Enviando solicitud…' : 'Solicitar presupuesto'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default PresupuestoRodajeModal;
