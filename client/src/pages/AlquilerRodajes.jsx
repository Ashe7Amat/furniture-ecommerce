import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useIdioma } from '../context/LanguageContext';
import '../styles/AlquilerRodajes.css';

const PASOS = ['01', '02', '03'];
export default function AlquilerRodajes() {
  const { t } = useIdioma();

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