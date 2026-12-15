import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const PrivacyPolicy = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout eyebrow={t('privacy.eyebrow')} title={t('privacy.title')} tagline={t('privacy.tagline')}>
      <div>
        <h2 className="info-subhead-divided">{t('privacy.s1Title')}</h2>
        <p>
          {t('privacy.s1Pre')} <strong>{BRAND.contacto.razonSocial}</strong> {t('privacy.s1Mid')} <strong>{BRAND.contacto.email}</strong> {t('privacy.s1Post')}
        </p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s2Title')}</h2>
        <ul>
          <li><strong>{t('privacy.s2Li1Title')}</strong> {t('privacy.s2Li1Desc')}</li>
          <li><strong>{t('privacy.s2Li2Title')}</strong> {t('privacy.s2Li2Desc')}</li>
          <li><strong>{t('privacy.s2Li3Title')}</strong> {t('privacy.s2Li3Desc')}</li>
          <li><strong>{t('privacy.s2Li4Title')}</strong> {t('privacy.s2Li4Desc')}</li>
          <li><strong>{t('privacy.s2Li5Title')}</strong> {t('privacy.s2Li5Desc')}</li>
        </ul>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s3Title')}</h2>
        <ul>
          <li>{t('privacy.s3Li1')}</li>
          <li>{t('privacy.s3Li2')}</li>
          <li>{t('privacy.s3Li3')}</li>
          <li>{t('privacy.s3Li4')}</li>
          <li>{t('privacy.s3Li5')}</li>
        </ul>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s4Title')}</h2>
        <p>{t('privacy.s4Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s5Title')}</h2>
        <p>{t('privacy.s5Text')}</p>
        <ul>
          <li><strong>Stripe</strong> — {t('privacy.s5Li1')}</li>
          <li><strong>Supabase</strong> — {t('privacy.s5Li2')}</li>
          <li><strong>Resend</strong> — {t('privacy.s5Li3')}</li>
        </ul>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s6Title')}</h2>
        <p>{t('privacy.s6Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s7Title')}</h2>
        <p>
          {t('privacy.s7Pre')} <strong>{BRAND.contacto.email}</strong>. {t('privacy.s7Post')}
        </p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s8Title')}</h2>
        <p>{t('privacy.s8Text')}</p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('privacy.s9Title')}</h2>
        <p>{t('privacy.s9Text')}</p>
      </div>
    </InfoPageLayout>
  );
};

export default PrivacyPolicy;
