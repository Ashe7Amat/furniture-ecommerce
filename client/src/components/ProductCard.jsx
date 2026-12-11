// client/src/components/ProductCard.jsx
import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { FavoritesContext } from '../context/FavoritesContext';
import { CompareContext } from '../context/CompareContext';
import { textoPrecio, tienePrecio } from '../utils/format';
import { PLACEHOLDER_IMG, miniatura, obtenerVariantesWebp } from '../utils/images';
import QuickViewModal from './QuickViewModal';
import '../styles/ProductCard.css';
import ReferenciaProducto from './ReferenciaProducto';

// nivelTitulo: el catálogo pinta las tarjetas bajo su h1 (h2); la portada, bajo «Piezas destacadas» (h3).
const ProductCard = ({ mueble, nivelTitulo: Titulo = 'h2' }) => {
  const { toggleFavorite, isFavorite, favorites } = useContext(FavoritesContext);
  const { toggleCompare, isInCompare } = useContext(CompareContext) || {};
  const [isPopping, setIsPopping] = useState(false);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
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

  return (
    <>
      <Link to={`/mueble/${mueble.id}`} className={`product-card ${esVendido ? 'is-sold' : ''}`}>
        <div className="product-image-container">
          {usarPictureWebp && variantesWebp ? (
            <picture className="product-picture">
              <source
                type="image/webp"
                srcSet={variantesWebp.srcset}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
              />
              <img
                src={imageUrl}
                alt={mueble.nombre || 'Mueble'}
                className={`product-image ${esVendido ? 'product-image--sold' : ''}`}
                loading="lazy"
                decoding="async"
                width="320"
                height="320"
              />
            </picture>
          ) : (
            <img
              src={imageUrl}
              alt={mueble.nombre || 'Mueble'}
              className={`product-image ${esVendido ? 'product-image--sold' : ''}`}
              loading="lazy"
              decoding="async"
              width="320"
              height="320"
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
              height="320"
            />
          )}

          {/* Overlay esquina superior izquierda: Disponible, Alquilado o Vendido */}
          <div className="product-badge-overlay">
            {esVendido ? (
              <span className="product-badge product-badge--sold">Vendido</span>
            ) : esAlquilado ? (
              <span className="product-badge product-badge--rented">Alquilado</span>
            ) : (
              <span className="product-badge product-badge--available">Disponible</span>
            )}
          </div>

          {/* Overlay esquina superior derecha: Corazón de favoritos con fondo oscuro y backdrop-blur */}
          <button
            className={`fav-btn ${isPopping ? 'pop-anim' : ''}`}
            onClick={handleFavClick}
            aria-label="Favorito"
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
              aria-label={enComparador ? `Quitar ${mueble.nombre || 'pieza'} del comparador` : `Comparar ${mueble.nombre || 'pieza'}`}
              title={enComparador ? 'En el comparador' : 'Comparar pieza'}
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
            </button>
          )}

          {!esVendido && !esAlquilado && (
            <button className="quick-view-btn" onClick={handleQuickView}>Vista rápida</button>
          )}
          {totalFotos > 1 && (
            <span className="product-photo-count" aria-hidden="true">
              {totalFotos} fotos
            </span>
          )}
        </div>
        <div className="product-info">
          <Titulo className="product-title">{mueble.nombre}</Titulo>
          <ReferenciaProducto referencia={mueble.referencia} className="product-reference" />
          {mueble.descripcion && (
            <p className="product-description">{mueble.descripcion}</p>
          )}
          <div className="product-footer">
            <span className="price-value">
              {/* C2: vendida, el precio tachado; vendida y sin precio, nada. Si no, textoPrecio. */}
              {esVendido ? (
                tienePrecio(mueble) && (
                  <span style={{ textDecoration: 'line-through', color: 'var(--secondary-color)', fontSize: '0.9rem' }}>
                    {textoPrecio(mueble)}
                  </span>
                )
              ) : (
                textoPrecio(mueble)
              )}
            </span>
            <span className="product-cta">
              {esVendido ? 'Ver detalles →' : 'Solicitar información →'}
            </span>
          </div>
        </div>
      </Link>
      {isQuickViewOpen && <QuickViewModal mueble={mueble} onClose={() => setIsQuickViewOpen(false)} />}
    </>
  );
};

export default ProductCard;
