import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useIdioma } from '../context/LanguageContext';
import '../styles/ImageLightbox.css';

const ImageLightbox = ({ imagenes = [], indiceInicial = 0, nombre = '', abierto, onCerrar }) => {
  const { t } = useIdioma();
  const lista = Array.isArray(imagenes) && imagenes.length > 0 ? imagenes : [];
  const [indice, setIndice] = useState(indiceInicial);
  const [zoom, setZoom] = useState(false);
  const touchStartX = useRef(null);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!abierto) return;
    setIndice(Math.max(0, Math.min(indiceInicial, Math.max(0, lista.length - 1))));
    setZoom(false);
  }, [abierto, indiceInicial, lista.length]);

  useEffect(() => {
    if (!abierto) return undefined;
    const focoPrevio = document.activeElement;
    closeBtnRef.current?.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCerrar();
      } else if (e.key === 'ArrowRight' && lista.length > 1) {
        setZoom(false);
        setIndice((prev) => (prev + 1) % lista.length);
      } else if (e.key === 'ArrowLeft' && lista.length > 1) {
        setZoom(false);
        setIndice((prev) => (prev - 1 + lista.length) % lista.length);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (focoPrevio instanceof HTMLElement) focoPrevio.focus();
    };
  }, [abierto, lista.length, onCerrar]);

  if (!abierto || lista.length === 0) return null;

  const actual = lista[indice] || lista[0];

  const irAnterior = () => {
    setZoom(false);
    setIndice((prev) => (prev - 1 + lista.length) % lista.length);
  };

  const irSiguiente = () => {
    setZoom(false);
    setIndice((prev) => (prev + 1) % lista.length);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current == null || lista.length <= 1) return;
    const finX = e.changedTouches?.[0]?.clientX;
    if (finX == null) return;
    const delta = finX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) irSiguiente();
    else irAnterior();
  };

  return createPortal(
    <div
      className="lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('lightbox.aria', { nombre: nombre || t('lightbox.piezaFallback') })}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div className="lightbox-topbar">
        {lista.length > 1 ? (
          <span className="lightbox-counter">
            {indice + 1} / {lista.length}
          </span>
        ) : (
          <span />
        )}
        <div className="lightbox-controls">
          <button
            type="button"
            className="lightbox-btn"
            onClick={() => setZoom((z) => !z)}
            aria-label={zoom ? t('lightbox.reducirZoom') : t('lightbox.ampliarZoom')}
            aria-pressed={zoom}
          >
            {zoom ? '1×' : '2×'}
          </button>
          <button
            ref={closeBtnRef}
            type="button"
            className="lightbox-btn lightbox-close"
            onClick={onCerrar}
            aria-label={t('lightbox.cerrar')}
          >
            ✕
          </button>
        </div>
      </div>

      <div
        className="lightbox-stage"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={(e) => {
          if (e.target === e.currentTarget) onCerrar();
        }}
      >
        {lista.length > 1 && (
          <button
            type="button"
            className="lightbox-nav lightbox-prev"
            onClick={irAnterior}
            aria-label={t('lightbox.anterior')}
          >
            ‹
          </button>
        )}

        <div className={`lightbox-img-wrap${zoom ? ' is-zoomed' : ''}`}>
          <img
            src={actual}
            alt={`${nombre || t('lightbox.muebleFallback')} (${indice + 1} de ${lista.length})`}
            className={`lightbox-img${zoom ? ' is-zoomed' : ''}`}
            onClick={() => setZoom((z) => !z)}
          />
        </div>

        {lista.length > 1 && (
          <button
            type="button"
            className="lightbox-nav lightbox-next"
            onClick={irSiguiente}
            aria-label={t('lightbox.siguiente')}
          >
            ›
          </button>
        )}
      </div>
    </div>,
    document.body
  );
};

export default ImageLightbox;
