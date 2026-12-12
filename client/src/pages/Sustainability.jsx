import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const Sustainability = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout
      eyebrow={t('sustainability.eyebrow')}
      title={t('sustainability.title')}
      tagline={t('sustainability.tagline')}
      wide
      heroImage="/img/galeria-butacas.webp"
      heroImageMovil="/img/galeria-butacas-800.webp"
      heroAlt={t('sustainability.heroAlt')}
    >
      <p>
        {t('sustainability.p1Pre')} <strong>{t('sustainability.p1Strong')}</strong>{t('sustainability.p1Mid')} <strong>{BRAND.nombre}</strong> {t('sustainability.p1Post')}
      </p>
      <p>{t('sustainability.p2')}</p>

      <div className="info-pullquote">
        <p>&ldquo;{t('sustainability.quote')}&rdquo;</p>
      </div>

      <section className="info-editorial-section" aria-labelledby="sustainability-metricas-titulo">
        <h2 id="sustainability-metricas-titulo">{t('sustainability.metricasTitulo')}</h2>
        <div className="info-editorial-grid">
          <article className="info-editorial-card">
            <span className="info-editorial-num">01</span>
            <h3>{t('sustainability.metrica1Titulo')}</h3>
            <p>{t('sustainability.metrica1Desc')}</p>
          </article>
          <article className="info-editorial-card">
            <span className="info-editorial-num">02</span>
            <h3>{t('sustainability.metrica2Titulo')}</h3>
            <p>{t('sustainability.metrica2Desc')}</p>
          </article>
          <article className="info-editorial-card">
            <span className="info-editorial-num">03</span>
            <h3>{t('sustainability.metrica3Titulo')}</h3>
            <p>{t('sustainability.metrica3Desc')}</p>
          </article>
        </div>
      </section>

      <h2>{t('sustainability.h2')}</h2>

      <ul>
        <li>
          <strong>{t('sustainability.li1Title')}</strong> {t('sustainability.li1Desc')}
        </li>
        <li>
          <strong>{t('sustainability.li2Title')}</strong> {t('sustainability.li2Desc')}
        </li>
        <li>
          <strong>{t('sustainability.li3Title')}</strong> {t('sustainability.li3Desc')}
        </li>
        <li>
          <strong>{t('sustainability.li4Title')}</strong> {t('sustainability.li4Desc')}
        </li>
      </ul>

      <p>{t('sustainability.p3')}</p>
    </InfoPageLayout>
  );
};

export default Sustainability;
