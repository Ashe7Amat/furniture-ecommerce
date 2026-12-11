import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const About = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout eyebrow={t('about.eyebrow')} title={BRAND.nombre} tagline={BRAND.eslogan}>
      <p>
        {t('about.p1Pre')}{' '}<strong>{BRAND.nombre}</strong>. {t('about.p1Post')}
      </p>
      <p>{t('about.p2')}</p>

      <div className="info-pullquote">
        <p>&ldquo;{t('about.quote')}&rdquo;</p>
      </div>

      <p>{t('about.p3')}</p>
      <p>{t('about.p4')}</p>
    </InfoPageLayout>
  );
};

export default About;
