// client/src/components/ProductCard.jsx
import { useContext, useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FavoritesContext } from '../context/FavoritesContext';
import { CompareContext } from '../context/CompareContext';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import { textoPrecio, tienePrecio } from '../utils/format';
import { PLACEHOLDER_IMG, miniatura, obtenerVariantesWebp } from '../utils/images';
import { rutaMueble } from '../utils/slugMueble';
import QuickViewModal from './QuickViewModal';
import '../styles/ProductCard.css';
import ReferenciaProducto from './ReferenciaProducto';

const DIAS_NUEVO_MS = 14 * 24 * 60 * 60 * 1000;

const esPiezaNueva = (createdAt) => {
  if (!createdAt) return false;
  const ts = Date.parse(createdAt);
  if (!Number.isFinite(ts)) return false;
  const diff = Date.now() - ts;
  return diff >= -60000 && diff <= DIAS_NUEVO_MS;
};

// nivelTitulo: el catálogo pinta las tarjetas bajo su h1 (h2); la portada, bajo «Piezas destacadas» (h3).
const ProductCard = ({ mueble, nivelTitulo: Titulo = 'h2' }) => {
  const { toggleFavorite, isFavorite, favorites } = useContext(FavoritesContext);
  const { toggleCompare, isInCompare } = useContext(CompareContext) || {};
  const { lang, t } = useIdioma();
  const [isPopping, setIsPopping] = useState(false);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [cargada, setCargada] = useState(false);
  const imgRef = useRef(null);
  const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);
  const descripcionPieza = traducirCampoMueble(mueble, 'descripcion', lang);
  const precioTexto = textoPrecio(mueble, lang);
  const isFav = typeof isFavorite === 'function'
    ? isFavorite(mueble.id)
    : Boolean(favorites?.includes(mueble.id));
  const enComparador = typeof isInCompare === 'function' ? isInCompare(mueble.id) : false;
  // La tarjeta pinta la foto a unos 300 px: la miniatura de 400 px si la tiene (H61).
  const imageUrl = mueble.imagenes && mueble.imagenes.length > 0
    ? miniatura(mueble.imagenes[0])
    : PLACEHOLDER_IMG;
  const secondImageUrl = mueble.imagenes && mueble.imagenes.length > 1
    ? miniatura(mueble.imagenes[1])
    : null;
  const totalFotos = mueble.imagenes ? mueble.imagenes.length : 0;
  // <picture> solo se renderiza cuando las variantes .webp existen en el bucket.
  // Mientras no se haya ejecutado npm run images:optimize, usar <img> plano evita CLS por 400s.
  const usarPictureWebp = typeof import.meta !== 'undefined' && import.meta.env?.VITE_WEBP_OPTIMIZADAS === 'true';
  const variantesWebp = usarPictureWebp ? obtenerVariantesWebp(imageUrl) : null;

  useEffect(() => {
    const el = imgRef.current;
    setCargada(Boolean(el?.complete && el?.naturalWidth > 0));
  }, [imageUrl]);

  const handleFavClick = (e) => {
    e.preventDefault();
    toggleFavorite(mueble.id);
    setIsPopping(true);
    setTimeout(() => setIsPopping(false), 400);
  };

  const handleQuickView = (e) => {
    e.preventDefault();
    setIsQuickViewOpen(true);
  };

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare?.(mueble);
  };

  const esVendido = mueble.estado === 'vendido';
  const esAlquilado = mueble.estado === 'alquilado';
  const esNuevo = !esVendido && !esAlquilado && esPiezaNueva(mueble.created_at);
  const claseImagenPrincipal = `product-image${cargada ? ' is-loaded' : ''}${esVendido ? ' product-image--sold' : ''}`;

  return (
    <>
      <Link to={rutaMueble(mueble)} className={`product-card ${esVendido ? 'is-sold' : ''}`}>
        <div className="product-image-container">
          {usarPictureWebp && variantesWebp ? (
            <picture className="product-picture">
              <source
                type="image/webp"
                srcSet={variantesWebp.srcset}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
              />
              <img
                ref={imgRef}
                src={imageUrl}
                alt={nombrePieza || t('product.muebleAlt')}
                className={claseImagenPrincipal}
                onLoad={() => setCargada(true)}
                onError={() => setCargada(true)}
                loading="lazy"
                decoding="async"
                width="320"
                height="400"
              />
            </picture>
          ) : (
            <img
              ref={imgRef}
              src={imageUrl}
              alt={nombrePieza || t('product.muebleAlt')}
              className={claseImagenPrincipal}
              onLoad={() => setCargada(true)}
              onError={() => setCargada(true)}
              loading="lazy"
              decoding="async"
              width="320"
              height="400"
            />
          )}

          {secondImageUrl && (
            <img
              src={secondImageUrl}
              alt=""
              aria-hidden="true"
              className={`product-image product-image--hover ${esVendido ? 'product-image--sold' : ''}`}
              loading="lazy"
              decoding="async"
              width="320"
              height="400"
            />
          )}

          {/* Overlay esquina superior izquierda: Vendido, Alquilado o Nuevo (<= 14 días) */}
          {(esVendido || esAlquilado || esNuevo) && (
            <div className="product-badge-overlay">
              {esVendido ? (
                <span className="product-badge product-badge--sold">{t('product.vendido')}</span>
              ) : esAlquilado ? (
                <span className="product-badge product-badge--rented">{t('product.alquilado')}</span>
              ) : (
                <span className="product-badge product-badge--new">{t('product.nuevo')}</span>
              )}
            </div>
          )}

          {/* Overlay esquina superior derecha: Corazón de favoritos con fondo oscuro y backdrop-blur */}
          <button
            className={`fav-btn ${isPopping ? 'pop-anim' : ''}`}
            onClick={handleFavClick}
            aria-label={t('product.favorito')}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill={isFav ? "var(--accent-color)" : "none"}
              stroke={isFav ? "var(--accent-color)" : "var(--color-white)"}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="card-fav-svg"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>

          {typeof toggleCompare === 'function' && (
            <button
              type="button"
              className={`compare-btn ${enComparador ? 'is-active' : ''}`}
              onClick={handleCompareClick}
              aria-pressed={enComparador}
              aria-label={
                enComparador
                  ? t('product.quitarCompararAria', { nombre: nombrePieza || t('product.piezaFallback') })
                  : t('product.compararAria', { nombre: nombrePieza || t('product.piezaFallback') })
              }
              title={enComparador ? t('product.enComparadorTitle') : t('product.compararTitle')}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="7" height="16" rx="1.5" />
                <rect x="14" y="4" width="7" height="16" rx="1.5" />
              </svg>
              <span className="compare-tooltip" aria-hidden="true">
                {enComparador ? t('product.enComparadorTooltip') : t('product.compararTooltip')}
              </span>
            </button>
          )}

          {!esVendido && !esAlquilado && (
            <button className="quick-view-btn" onClick={handleQuickView}>{t('product.vistaRapida')}</button>
          )}
          {totalFotos > 1 && (
            <span className="product-photo-count" aria-hidden="true">
              {t('product.fotos', { count: totalFotos })}
            </span>
          )}
        </div>
        <div className="product-info">
          <Titulo className="product-title">{nombrePieza}</Titulo>
          <ReferenciaProducto referencia={mueble.referencia} className="product-reference" />
          {descripcionPieza && (
            <p className="product-description">{descripcionPieza}</p>
          )}
          <div className="product-footer">
            <span className="price-value">
              {/* C2: vendida, el precio tachado; vendida y sin precio, nada. Si no, textoPrecio. */}
              {esVendido ? (
                tienePrecio(mueble) && (
                  <span style={{ textDecoration: 'line-through', color: 'var(--secondary-color)', fontSize: '0.9rem' }}>
                    {precioTexto}
                  </span>
                )
              ) : (
                precioTexto
              )}
            </span>
            <span className="product-cta">
              {esVendido ? t('product.verDetalles') : t('product.solicitarInfoCard')}
            </span>
          </div>
        </div>
      </Link>
      {isQuickViewOpen && <QuickViewModal mueble={mueble} onClose={() => setIsQuickViewOpen(false)} />}
    </>
  );
};

export default ProductCard;
