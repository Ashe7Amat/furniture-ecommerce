import { Link } from 'react-router-dom';
import { useIdioma } from '../context/LanguageContext';
import '../styles/CheckoutResultado.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

const CheckoutCancelado = () => {
  const { t } = useIdioma();
  // Página de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('checkoutResult.canceladoSeoTitle'), noindex: true });

  return (
    <div className="checkout-resultado-page">
      <div className="checkout-resultado-box">
        <div className="error-icon">✕</div>
        <h1>{t('checkoutResult.canceladoTitulo')}</h1>
        <p className="success-msg">{t('checkoutResult.canceladoDesc')}</p>
        <Link to="/catalogo" className="checkout-btn-solid">{t('checkoutResult.volverTienda')}</Link>
      </div>
    </div>
  );
};

export default CheckoutCancelado;
