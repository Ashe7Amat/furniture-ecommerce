import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useIdioma } from '../context/LanguageContext';
import '../styles/ImageLightbox.css';

const ImageLightbox = ({ imagenes = [], indiceInicial = 0, nombre = '', abierto, onCerrar }) => {
  const { t } = useIdioma();
  const lista = Array.isArray(imagenes) && imagenes.length > 0 ? imagenes : [];
  const [indice, setIndice] = useState(indiceInicial);
  const [zoom, setZoom] = useState(false);
  const [dragY, setDragY] = useState(0);
  const touchStartRef = useRef(null);
  const closeBtnRef = useRef(null);
  const activeThumbRef = useRef(null);

  useEffect(() => {
    if (!abierto) return;
    setIndice(Math.max(0, Math.min(indiceInicial, Math.max(0, lista.length - 1))));
    setZoom(false);
    setDragY(0);
  }, [abierto, indiceInicial, lista.length]);

  useEffect(() => {
    if (!abierto || lista.length <= 1) return;
    activeThumbRef.current?.scrollIntoView?.({
      block: 'nearest',
      inline: 'center',
      behavior: 'smooth',
    });
  }, [abierto, indice, lista.length]);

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
    const touch = e.touches?.[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = {
      x: touch.clientX ?? null,
      y: touch.clientY ?? null,
    };
  };

  const handleTouchMove = (e) => {
    if (zoom || !touchStartRef.current) return;
    const touch = e.touches?.[0];
    if (!touch || touchStartRef.current.y == null || touch.clientY == null) return;
    const deltaY = touch.clientY - touchStartRef.current.y;
    const deltaX =
      touchStartRef.current.x != null && touch.clientX != null
        ? touch.clientX - touchStartRef.current.x
        : 0;
    if (deltaY > 0 && deltaY > Math.abs(deltaX)) {
      setDragY(Math.min(deltaY, 180));
    } else if (dragY !== 0) {
      setDragY(0);
    }
  };

  const handleTouchEnd = (e) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setDragY(0);
    if (!start) return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;

    const deltaX = start.x != null && touch.clientX != null ? touch.clientX - start.x : 0;
    const deltaY = start.y != null && touch.clientY != null ? touch.clientY - start.y : 0;

    if (!zoom && deltaY >= 80 && deltaY > Math.abs(deltaX) * 1.2) {
      onCerrar();
      return;
    }

    if (lista.length > 1 && Math.abs(deltaX) >= 40 && Math.abs(deltaX) >= Math.abs(deltaY)) {
      if (deltaX < 0) irSiguiente();
      else irAnterior();
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    setDragY(0);
  };

  const estiloArrastre =
    dragY > 0
      ? {
          transform: `translateY(${dragY}px)`,
          opacity: Math.max(0.35, 1 - dragY / 280),
          transition: 'none',
        }
      : undefined;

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
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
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

        <div
          className={`lightbox-img-wrap${zoom ? ' is-zoomed' : ''}${dragY > 0 ? ' is-dragging' : ''}`}
          style={estiloArrastre}
        >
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

      {lista.length > 1 && (
        <div className="lightbox-thumbs" role="region" aria-label={t('lightbox.miniaturasAria')}>
          {lista.map((img, i) => {
            const activa = i === indice;
            return (
              <button
                key={`${img}-${i}`}
                ref={activa ? activeThumbRef : null}
                type="button"
                className={`lightbox-thumb${activa ? ' is-active' : ''}`}
                aria-label={t('product.verImagenN', { n: i + 1 })}
                aria-current={activa ? 'true' : undefined}
                onClick={() => {
                  setZoom(false);
                  setIndice(i);
                }}
              >
                <img src={img} alt="" loading="lazy" decoding="async" />
              </button>
            );
          })}
        </div>
      )}
    </div>,
    document.body
  );
};

export default ImageLightbox;
