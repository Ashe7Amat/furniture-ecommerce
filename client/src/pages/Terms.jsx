import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const Terms = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout eyebrow={t('terms.eyebrow')} title={t('terms.title')} tagline={t('terms.tagline')}>
      <div>
        <h2 className="info-subhead-divided">{t('terms.s1Title')}</h2>
        <p>{t('terms.s1Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s2Title')}</h2>
        <p>{t('terms.s2Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s3Title')}</h2>
        <p>{t('terms.s3Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s4Title')}</h2>
        <p>{t('terms.s4Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s5Title')}</h2>
        <p>{t('terms.s5Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s6Title')}</h2>
        <p>
          {t('terms.s6Pre')} <strong>{BRAND.contacto.email}</strong>. {t('terms.s6Post')}
        </p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s7Title')}</h2>
        <p>{t('terms.s7Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s8Title')}</h2>
        <p>{t('terms.s8Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('terms.s9Title')}</h2>
        <p>{t('terms.s9Text')}</p>
      </div>
    </InfoPageLayout>
  );
};

export default Terms;
