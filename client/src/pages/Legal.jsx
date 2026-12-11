import { Link } from 'react-router-dom';
import InfoPageLayout from '../components/InfoPageLayout';
import { useIdioma } from '../context/LanguageContext';
import { BRAND } from '../theme/brand.config';

const Legal = () => {
  const { t } = useIdioma();

  return (
    <InfoPageLayout eyebrow={t('legal.eyebrow')} title={t('legal.title')} tagline={t('legal.tagline')}>
      <div>
        <h2 className="info-subhead-divided">{t('legal.s1Title')}</h2>
        <p>{t('legal.s1Text')}</p>
        <ul>
          <li><strong>{t('legal.social')}</strong>{` ${BRAND.contacto.razonSocial}`}</li>
          <li><strong>{t('legal.nif')}</strong>{` ${BRAND.contacto.cif}`}</li>
          <li><strong>{t('legal.domicilio')}</strong>{` ${BRAND.contacto.direccion}, ${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}`}</li>
          <li><strong>{t('legal.contacto')}</strong>{` ${BRAND.contacto.email}`}</li>
        </ul>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('legal.s2Title')}</h2>
        <p>
          {t('legal.s2TextPre')}{' '}
          <Link to="/terminos">{t('footer.terminos')}</Link>{t('legal.s2TextMid')}{' '}
          <Link to="/privacidad">{t('footer.politicaPrivacidad')}</Link>.
        </p>
      </div>

      <div>
        <h2 className="info-subhead-divided">{t('legal.s3Title')}</h2>
        <p>{t('legal.s3Text')}</p>
      </div>
    </InfoPageLayout>
  );
};

export default Legal;
