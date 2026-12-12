import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useIdioma } from '../context/LanguageContext';
import { formatPrice } from '../utils/format';
import {
  DURACION_MIN_DIAS,
  calcularOrientacionAlquiler
} from '../utils/alquilerSimulador';
import '../styles/AlquilerRodajes.css';

const PASOS = ['01', '02', '03'];
const DURACIONES_RAPIDAS = [1, 3, 7, 15, 30];
const MAX_DIAS_ORIENTADOR = 60;

export default function AlquilerRodajes() {
  const { t } = useIdioma();
  const [dias, setDias] = useState(3);
  const [tarifaDiaria, setTarifaDiaria] = useState(50);
  const [entrega, setEntrega] = useState('almacen');

  const estimacion = useMemo(
    () => calcularOrientacionAlquiler({ dias, tarifaDiaria, entrega }),
    [dias, tarifaDiaria, entrega]
  );

  const handleDiasChange = (valor) => {
    const num = Number(valor);
    if (!Number.isFinite(num)) {
      setDias(DURACION_MIN_DIAS);
      return;
    }
    setDias(Math.min(MAX_DIAS_ORIENTADOR, Math.max(DURACION_MIN_DIAS, Math.round(num))));
  };

  const handleTarifaChange = (valor) => {
    if (valor === '') {
      setTarifaDiaria(0);
      return;
    }
    const num = Number(valor);
    setTarifaDiaria(Number.isFinite(num) && num >= 0 ? num : 0);
  };

  const unidadDias = estimacion.dias === 1 ? t('rodajes.orientadorDia') : t('rodajes.orientadorDiasUnidad');

  return (
    <>
      <Seo
        title={t('rodajes.seoTitulo')}
        description={t('rodajes.seoDesc')}
        url="/alquiler-rodajes"
        canonical="/alquiler-rodajes"
      />
      <div className="rodajes-page">
        <div className="rodajes-inner">
          <header className="rodajes-hero">
            <span className="rodajes-eyebrow">{t('rodajes.eyebrow')}</span>
            <h1 className="rodajes-title">{t('rodajes.seoTitulo')}</h1>
            <p className="rodajes-lead">{t('rodajes.lead')}</p>
            <div className="rodajes-cta-group">
              <Link to="/catalogo?modalidad=alquiler" className="rodajes-btn rodajes-btn--primary">
                {t('rodajes.ctaCatalogo')}
              </Link>
              <Link to="/contacto?asunto=alquiler" className="rodajes-btn rodajes-btn--secondary">
                {t('rodajes.ctaPresupuesto')}
              </Link>
            </div>
          </header>

          <section className="rodajes-section" aria-labelledby="rodajes-pasos-titulo">
            <div className="rodajes-section-head">
              <span className="rodajes-section-eyebrow">{t('rodajes.flujo')}</span>
              <h2 id="rodajes-pasos-titulo" className="rodajes-section-title">
                {t('rodajes.comoAlquilar')}
              </h2>
            </div>
            <ol className="rodajes-steps-grid">
              {PASOS.map((numero, idx) => (
                <li key={numero} className="rodajes-step-card">
                  <span className="rodajes-step-num" aria-hidden="true">
                    {numero}
                  </span>
                  <h3 className="rodajes-card-title">{t(`rodajes.paso${idx + 1}Titulo`)}</h3>
                  <p className="rodajes-card-text">{t(`rodajes.paso${idx + 1}Desc`)}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="rodajes-section" aria-labelledby="rodajes-condiciones-titulo">
            <div className="rodajes-section-head">
              <span className="rodajes-section-eyebrow">{t('rodajes.condEyebrow')}</span>
              <h2 id="rodajes-condiciones-titulo" className="rodajes-section-title">
                {t('rodajes.condTitulo')}
              </h2>
            </div>
            <div className="rodajes-conditions-grid">
              <article className="rodajes-condition-card">
                <h3 className="rodajes-card-title">{t('rodajes.tarifasTitulo')}</h3>
                <p className="rodajes-card-text">{t('rodajes.tarifasDesc')}</p>
              </article>

              <article className="rodajes-condition-card">
                <h3 className="rodajes-card-title">{t('rodajes.fianzaTitulo')}</h3>
                <p className="rodajes-card-text">{t('rodajes.fianzaDesc')}</p>
              </article>

              <article className="rodajes-condition-card">
                <h3 className="rodajes-card-title">{t('rodajes.recogidaTitulo')}</h3>
                <p className="rodajes-card-text">{t('rodajes.recogidaDesc')}</p>
              </article>
            </div>
          </section>

          <section id="rodajes-orientador" className="rodajes-section rodajes-orientador" aria-labelledby="rodajes-orientador-titulo">
            <div className="rodajes-section-head">
              <span className="rodajes-section-eyebrow">{t('rodajes.orientadorEyebrow')}</span>
              <h2 id="rodajes-orientador-titulo" className="rodajes-section-title">
                {t('rodajes.orientadorTitulo')}
              </h2>
              <p className="rodajes-orientador-desc">{t('rodajes.orientadorDesc')}</p>
            </div>

            <div className="rodajes-orientador-grid">
              <div className="rodajes-orientador-controls">
                <div className="rodajes-orientador-field">
                  <div className="rodajes-orientador-label-row">
                    <label htmlFor="orientador-dias">{t('rodajes.orientadorDias')}</label>
                    <span className="rodajes-orientador-badge">{estimacion.dias} {unidadDias}</span>
                  </div>
                  <div className="rodajes-orientador-dias-inputs">
                    <input
                      type="range"
                      min={DURACION_MIN_DIAS}
                      max={MAX_DIAS_ORIENTADOR}
                      value={dias}
                      onChange={(e) => handleDiasChange(e.target.value)}
                      className="rodajes-orientador-range"
                      aria-hidden="true"
                      tabIndex={-1}
                    />
                    <input
                      id="orientador-dias"
                      type="number"
                      min={DURACION_MIN_DIAS}
                      max={MAX_DIAS_ORIENTADOR}
                      value={dias}
                      onChange={(e) => handleDiasChange(e.target.value)}
                      className="rodajes-orientador-number"
                    />
                  </div>
                  <div className="rodajes-orientador-pills">
                    {DURACIONES_RAPIDAS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`rodajes-orientador-pill${dias === d ? ' is-active' : ''}`}
                        aria-pressed={dias === d}
                        onClick={() => setDias(d)}
                      >
                        {d} {d === 1 ? t('rodajes.orientadorDia') : t('rodajes.orientadorDiasUnidad')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rodajes-orientador-field">
                  <label htmlFor="orientador-tarifa">{t('rodajes.orientadorTarifa')}</label>
                  <input
                    id="orientador-tarifa"
                    type="number"
                    min="0"
                    step="5"
                    value={tarifaDiaria}
                    onChange={(e) => handleTarifaChange(e.target.value)}
                    className="rodajes-orientador-input"
                  />
                </div>

                <div className="rodajes-orientador-field" role="group" aria-labelledby="orientador-logistica-label">
                  <span id="orientador-logistica-label" className="rodajes-orientador-label">{t('rodajes.orientadorLogistica')}</span>
                  <div className="rodajes-orientador-toggle">
                    <button
                      type="button"
                      className={`rodajes-orientador-opt${entrega === 'almacen' ? ' is-active' : ''}`}
                      aria-pressed={entrega === 'almacen'}
                      onClick={() => setEntrega('almacen')}
                    >
                      {t('rodajes.orientadorAlmacen')}
                    </button>
                    <button
                      type="button"
                      className={`rodajes-orientador-opt${entrega === 'entrega' ? ' is-active' : ''}`}
                      aria-pressed={entrega === 'entrega'}
                      onClick={() => setEntrega('entrega')}
                    >
                      {t('rodajes.orientadorEntrega')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="rodajes-orientador-result" aria-live="polite">
                <dl className="rodajes-orientador-breakdown">
                  <div className="rodajes-orientador-row">
                    <dt>{t('rodajes.orientadorBase', { dias: estimacion.dias, unidad: unidadDias })}</dt>
                    <dd>{formatPrice(estimacion.base)} €</dd>
                  </div>
                  {estimacion.porcentajeDescuento > 0 && (
                    <div className="rodajes-orientador-row rodajes-orientador-row--accent">
                      <dt>{t('rodajes.orientadorDescuentoTramo', { porcentaje: estimacion.porcentajeDescuento })}</dt>
                      <dd>-{formatPrice(estimacion.descuento)} €</dd>
                    </div>
                  )}
                  <div className="rodajes-orientador-row rodajes-orientador-row--total">
                    <dt>{t('rodajes.orientadorSubtotal')}</dt>
                    <dd>{formatPrice(estimacion.alquilerNeto)} €</dd>
                  </div>
                  <div className="rodajes-orientador-row">
                    <dt>{t('rodajes.orientadorFianza', { porcentaje: estimacion.fianzaPorcentaje })}</dt>
                    <dd>{formatPrice(estimacion.fianza)} €</dd>
                  </div>
                  <div className="rodajes-orientador-row">
                    <dt>{t('rodajes.orientadorLogistica')}</dt>
                    <dd>{entrega === 'almacen' ? t('rodajes.orientadorLogisticaAlmacen') : t('rodajes.orientadorLogisticaEntrega')}</dd>
                  </div>
                </dl>

                <div className="rodajes-orientador-tier">
                  {estimacion.tramoActivo ? (
                    <>
                      <strong>{t('rodajes.orientadorTramoTitulo', { dias: estimacion.tramoActivo.desdeDias })}</strong>
                      {estimacion.porcentajeDescuento === 0 && (
                        <span>{t('rodajes.orientadorTramoNota', { dias: estimacion.tramoActivo.desdeDias })}</span>
                      )}
                    </>
                  ) : (
                    <span>{t('rodajes.orientadorTramoEstandar')}</span>
                  )}
                </div>

                <p className="rodajes-orientador-note">{t('rodajes.orientadorNota')}</p>

                <Link to="/catalogo?modalidad=alquiler" className="rodajes-btn rodajes-btn--primary rodajes-orientador-cta">
                  {t('rodajes.verPiezas')}
                </Link>
              </div>
            </div>
          </section>

          <section className="rodajes-closing" aria-labelledby="rodajes-cierre-titulo">
            <div className="rodajes-closing-copy">
              <h2 id="rodajes-cierre-titulo" className="rodajes-closing-title">
                {t('rodajes.cierreTitulo')}
              </h2>
              <p className="rodajes-closing-text">{t('rodajes.cierreDesc')}</p>
            </div>
            <div className="rodajes-cta-group">
              <Link to="/catalogo?modalidad=alquiler" className="rodajes-btn rodajes-btn--primary">
                {t('rodajes.verPiezas')}
              </Link>
              <Link to="/contacto?asunto=alquiler" className="rodajes-btn rodajes-btn--secondary">
                {t('rodajes.contactar')}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}