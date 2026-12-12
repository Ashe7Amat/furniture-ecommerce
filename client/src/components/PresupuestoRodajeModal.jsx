import { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { enviarContacto } from '../services/api';
import { trackEvent } from '../utils/analytics';
import { formatPrice } from '../utils/format';
import { esFecha, diasEntre, textoDias } from '../utils/reservas';
import useDialogoModal from '../utils/useDialogoModal';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import { urlWhatsappRodaje } from '../utils/compartir';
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
  const { lang, t } = useIdioma();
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
      return t('shootModal.errSinPiezas');
    }
    if (!formData.nombre.trim() || formData.nombre.trim().length < 2) {
      return t('shootModal.errNombre');
    }
    if (!EMAIL_REGEX.test(formData.email.trim())) {
      return t('shootModal.errEmail');
    }
    const tieneInicio = Boolean(formData.fechaInicio);
    const tieneFin = Boolean(formData.fechaFin);
    if (tieneInicio !== tieneFin) {
      return t('shootModal.errFechasIncompletas');
    }
    if (tieneInicio && tieneFin && formData.fechaFin < formData.fechaInicio) {
      return t('shootModal.errFechasOrden');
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
          aria-label={t('shootModal.cerrar')}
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
          <span className="pr-eyebrow">{t('shootModal.eyebrow')}</span>
          <h2 id="pr-title" className="pr-title">
            {t('shootModal.titulo')}
          </h2>
          <p className="pr-subtitle">
            {listaPiezas.length === 1
              ? t('shootModal.subtituloUna')
              : t('shootModal.subtituloVarias', { count: listaPiezas.length })}
          </p>
        </div>

        {status === 'sent' ? (
          <div className="pr-success" role="status">
            <div className="pr-success-icon">✓</div>
            <h3 className="pr-success-title">{t('shootModal.exitoTitulo')}</h3>
            <p className="pr-success-desc">
              {t('shootModal.exitoDesc', {
                count: listaPiezas.length,
                unidad: listaPiezas.length === 1 ? t('catalog.pieza') : t('catalog.piezas'),
              })}
            </p>
            <button type="button" className="pr-btn pr-btn-primary" onClick={onClose}>
              {t('shootModal.cerrarBtn')}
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
              <div className="pr-summary" aria-label={t('shootModal.resumenAria')}>
                <ul className="pr-pieces-list">
                  {listaPiezas.map((p) => (
                    <li key={p.id || p.nombre} className="pr-piece-item">
                      <span className="pr-piece-name">
                        {traducirCampoMueble(p, 'nombre', lang)}
                        {p.referencia && <span className="pr-piece-ref"> · {t('header.refPrefix')} {p.referencia}</span>}
                      </span>
                      <span className="pr-piece-price">
                        {Number(p.precio_alquiler_dia) > 0
                          ? t('header.precioDia', { precio: formatPrice(p.precio_alquiler_dia) })
                          : t('shootModal.aConsultar')}
                      </span>
                    </li>
                  ))}
                </ul>

                {(resumen.dias > 0 || resumen.tarifaDiaria > 0) && (
                  <div className="pr-totals">
                    {resumen.dias > 0 && (
                      <div className="pr-total-row">
                        <span>{t('shootModal.duracionEstimada')}</span>
                        <strong>{textoDias(resumen.dias, lang)}</strong>
                      </div>
                    )}
                    {resumen.tarifaDiaria > 0 && (
                      <div className="pr-total-row">
                        <span>
                          {t('shootModal.tarifaDiaria', {
                            count: resumen.piezasConTarifa,
                            unidad: resumen.piezasConTarifa === 1 ? t('catalog.pieza') : t('catalog.piezas'),
                          })}
                        </span>
                        <strong>{t('header.precioDia', { precio: formatPrice(resumen.tarifaDiaria) })}</strong>
                      </div>
                    )}
                    {resumen.totalEstimado !== null && (
                      <div className="pr-total-row pr-total-row--highlight">
                        <span>{t('shootModal.totalEstimado')}</span>
                        <strong>{formatPrice(resumen.totalEstimado)} €</strong>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="pr-row">
              <div className="pr-field">
                <label htmlFor="pr-nombre">{t('shootModal.nombre')}</label>
                <input
                  id="pr-nombre"
                  type="text"
                  autoComplete="name"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  placeholder={t('shootModal.nombrePlaceholder')}
                  required
                />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-email">{t('shootModal.email')}</label>
                <input
                  id="pr-email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={t('shootModal.emailPlaceholder')}
                  required
                />
              </div>
            </div>

            <div className="pr-field">
              <label htmlFor="pr-productora">{t('shootModal.productora')}</label>
              <input
                id="pr-productora"
                type="text"
                value={formData.productora}
                onChange={(e) => setFormData({ ...formData, productora: e.target.value })}
                placeholder={t('shootModal.productoraPlaceholder')}
              />
            </div>

            <div className="pr-row">
              <div className="pr-field">
                <label htmlFor="pr-fecha-inicio">{t('shootModal.fechaInicio')}</label>
                <input
                  id="pr-fecha-inicio"
                  type="date"
                  value={formData.fechaInicio}
                  onChange={(e) => setFormData({ ...formData, fechaInicio: e.target.value })}
                />
              </div>

              <div className="pr-field">
                <label htmlFor="pr-fecha-fin">{t('shootModal.fechaFin')}</label>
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
              <label htmlFor="pr-notas">{t('shootModal.notas')}</label>
              <textarea
                id="pr-notas"
                rows="3"
                value={formData.notas}
                onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                placeholder={t('shootModal.notasPlaceholder')}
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
                {status === 'sending' ? t('shootModal.enviando') : t('shootModal.enviar')}
              </button>
              {listaPiezas.length > 0 && (
                <a
                  href={urlWhatsappRodaje({
                    piezas: listaPiezas,
                    nombre: formData.nombre,
                    productora: formData.productora,
                    fechaInicio: formData.fechaInicio,
                    fechaFin: formData.fechaFin,
                    notas: formData.notas,
                    resumen,
                    lang
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pr-btn pr-btn-whatsapp"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  {t('shootModal.enviarWhatsapp')}
                </a>
              )}
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default PresupuestoRodajeModal;
