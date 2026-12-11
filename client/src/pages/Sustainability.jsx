import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const Sustainability = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout eyebrow={t('sustainability.eyebrow')} title={t('sustainability.title')} tagline={t('sustainability.tagline')}>
      <p>
        {t('sustainability.p1Pre')} <strong>{t('sustainability.p1Strong')}</strong>{t('sustainability.p1Mid')} <strong>{BRAND.nombre}</strong> {t('sustainability.p1Post')}
      </p>
      <p>{t('sustainability.p2')}</p>

      <div className="info-pullquote">
        <p>&ldquo;{t('sustainability.quote')}&rdquo;</p>
      </div>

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
