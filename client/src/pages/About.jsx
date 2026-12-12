import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const About = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout
      eyebrow={t('about.eyebrow')}
      title={BRAND.nombre}
      tagline={BRAND.eslogan}
      wide
      heroImage="/img/hero-almacen.webp"
      heroImageMovil="/img/hero-almacen-800.webp"
      heroAlt={t('about.heroAlt')}
    >
      <p>
        {t('about.p1Pre')}{' '}<strong>{BRAND.nombre}</strong>. {t('about.p1Post')}
      </p>
      <p>{t('about.p2')}</p>

      <div className="info-pullquote">
        <p>&ldquo;{t('about.quote')}&rdquo;</p>
      </div>

      <p>{t('about.p3')}</p>
      <p>{t('about.p4')}</p>

      <section className="info-editorial-section" aria-labelledby="about-pilares-titulo">
        <h2 id="about-pilares-titulo">{t('about.pilaresTitulo')}</h2>
        <div className="info-editorial-grid">
          <article className="info-editorial-card">
            <span className="info-editorial-num">01</span>
            <h3>{t('about.card1Titulo')}</h3>
            <p>{t('about.card1Desc')}</p>
          </article>
          <article className="info-editorial-card">
            <span className="info-editorial-num">02</span>
            <h3>{t('about.card2Titulo')}</h3>
            <p>{t('about.card2Desc')}</p>
          </article>
          <article className="info-editorial-card">
            <span className="info-editorial-num">03</span>
            <h3>{t('about.card3Titulo')}</h3>
            <p>{t('about.card3Desc')}</p>
          </article>
        </div>
      </section>
    </InfoPageLayout>
  );
};

export default About;
