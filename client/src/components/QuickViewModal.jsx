import { useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import { textoPrecio, tienePrecio } from '../utils/format';
import { rutaPreguntarPorPieza } from '../utils/preguntarPorPieza';
import { comprasActivas } from '../utils/compras';
import { urlWhatsappPieza } from '../utils/compartir';
import { extraerMedidas } from '../utils/medidas';
import { PLACEHOLDER_IMG } from '../utils/images';
import { rutaMueble } from '../utils/slugMueble';
import '../styles/QuickViewModal.css';
import ReferenciaProducto from './ReferenciaProducto';

const QuickViewModal = ({ mueble, onClose }) => {
  const { addToCart, cestaLlena } = useContext(CartContext);
  const { toggleFavorite, isFavorite } = useContext(FavoritesContext);
  const { lang, t } = useIdioma();
  const closeBtnRef = useRef(null);
  const isFav = isFavorite(mueble.id);
  const isSold = mueble.estado === 'vendido';
  const isAlquilado = mueble.estado === 'alquilado';
  const imageUrl = mueble.imagenes?.[0] || PLACEHOLDER_IMG;
  const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);
  const categoriaPieza = traducirCampoMueble(mueble, 'categoria', lang);
  const descripcionPieza = traducirCampoMueble(mueble, 'descripcion', lang);
  const materialPieza = traducirCampoMueble(mueble, 'material', lang)?.trim() || '';
  const epocaPieza = traducirCampoMueble(mueble, 'epoca', lang)?.trim() || '';
  const medidasDirectas = typeof mueble.medidas === 'string' ? mueble.medidas.trim() : '';
  const medidasDesc = extraerMedidas(mueble.descripcion);
  const medidasPieza = [medidasDirectas, medidasDesc].find((m) => m && m !== 'Medidas bajo consulta') || '';
  const metaPills = [medidasPieza, materialPieza, epocaPieza].filter(Boolean);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  // C4: antes añadía siempre para comprar, también una pieza que solo se alquila (y llegaba a la
  // cesta sin precio). Sin precio de venta, para alquilar, como la ficha.
  const handleAddToCart = () => {
    addToCart(mueble, mueble.precio_venta ? 'compra' : 'alquiler');
    onClose();
  };

  return createPortal(
    <div className="qv-overlay" role="dialog" aria-modal="true" aria-labelledby="qv-title" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="qv-card">
        <button className="qv-close" onClick={onClose} aria-label={t('product.cerrar')} ref={closeBtnRef}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>

        <div className="qv-image-wrap">
          <img src={imageUrl} alt={nombrePieza} loading="lazy" decoding="async" />
          {isSold && <span className="qv-status-tag sold">{t('product.vendido')}</span>}
          {isAlquilado && <span className="qv-status-tag rented">{t('product.alquilado')}</span>}
        </div>

        <div className="qv-body">
          <span className="qv-category">{categoriaPieza}</span>
          <h3 id="qv-title" className="qv-name font-display">{nombrePieza}</h3>
          <ReferenciaProducto referencia={mueble.referencia} className="qv-ref" />
          {metaPills.length > 0 && (
            <ul className="qv-meta-pills">
              {metaPills.map((dato) => (
                <li key={dato} className="qv-meta-pill">{dato}</li>
              ))}
            </ul>
          )}
          {descripcionPieza && <p className="qv-desc">{descripcionPieza}</p>}
          <span className="qv-price font-display">
            {textoPrecio(mueble, lang)}
          </span>

          <div className="qv-actions">
            {/* C3: disponible y sin precios a la vista (o con la compra online apagada), se pregunta por ella en vez de comprarla */}
            {!isSold && !isAlquilado && (!tienePrecio(mueble) || !comprasActivas()) ? (
              <Link to={rutaPreguntarPorPieza(mueble)} className="qv-btn qv-btn-solid" onClick={onClose}>
                {t('product.preguntarPorPieza')}
              </Link>
            ) : (
              <button className="qv-btn qv-btn-solid" onClick={handleAddToCart} disabled={isSold || isAlquilado || cestaLlena}>
                {isSold ? t('product.agotado') : isAlquilado ? t('product.alquilado') : cestaLlena ? t('product.cestaLlena') : t('product.anadirALaCesta')}
              </button>
            )}
            <button className={`qv-btn qv-btn-ghost ${isFav ? 'active' : ''}`} onClick={() => toggleFavorite(mueble.id)}>
              {isFav ? t('product.enFavoritos') : t('product.anadirFavoritos')}
            </button>
          </div>

          <div className="qv-footer-links">
            <Link to={rutaMueble(mueble)} className="qv-link-full" onClick={onClose}>{t('product.verFichaCompleta')}</Link>
            <a
              href={urlWhatsappPieza(mueble, { lang })}
              target="_blank"
              rel="noopener noreferrer"
              className="qv-link-whatsapp"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default QuickViewModal;
