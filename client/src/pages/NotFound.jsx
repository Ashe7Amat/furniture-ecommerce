import { Link } from 'react-router-dom';
import { useIdioma } from '../context/LanguageContext';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import '../styles/NotFound.css';

const NotFound = () => {
  const { t } = useIdioma();
  useDocumentMeta({ title: t('notFound.seoTitle'), noindex: true });

  return (
    <div className="not-found-page">
      <span className="not-found-code font-display">404</span>
      <h1>{t('notFound.titulo')}</h1>
      <p>{t('notFound.desc')}</p>
      <div className="not-found-actions">
        <Link to="/" className="not-found-btn">{t('notFound.volverInicio')}</Link>
        <Link to="/catalogo" className="not-found-link">{t('notFound.verCatalogo')}</Link>
      </div>
      {/* H40: si buscaba una pieza concreta que ya no está, que pueda preguntar por ella. */}
      <p className="not-found-contacto">
        {t('notFound.contactoPre')} <Link to="/contacto">{t('notFound.escribenos')}</Link> {t('notFound.contactoPost')}
      </p>
    </div>
  );
};

export default NotFound;
