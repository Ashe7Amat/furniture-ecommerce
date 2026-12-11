import { useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { CompareContext } from '../context/CompareContext';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import useDialogoModal from '../utils/useDialogoModal';
import { formatPrice, textoPrecio } from '../utils/format';
import { PLACEHOLDER_IMG, miniatura } from '../utils/images';
import { extraerMedidas } from '../utils/medidas';
import { rutaMueble } from '../utils/slugMueble';
import '../styles/Comparador.css';

const textoPrecioComparador = (mueble, lang, t) => {
  const venta = Number(mueble.precio_venta) > 0 ? `${formatPrice(mueble.precio_venta)} €` : null;
  const alquiler = Number(mueble.precio_alquiler_dia) > 0
    ? t('header.precioDia', { precio: formatPrice(mueble.precio_alquiler_dia) })
    : null;
  if (venta && alquiler) return `${venta} · ${t('compare.alqShort')} ${alquiler}`;
  return textoPrecio(mueble, lang);
};

const textoStockComparador = (mueble, t) => {
  const cantidad = mueble.stock != null ? Math.max(0, Number(mueble.stock)) : (mueble.estado === 'vendido' ? 0 : 1);
  return cantidad === 1 ? t('compare.ud') : t('compare.uds', { count: cantidad });
};

const textoDisponibilidad = (mueble, t) => {
  if (mueble.estado === 'vendido' || mueble.stock === 0) return t('product.agotado');
  if (mueble.estado === 'alquilado') return t('product.alquilado');
  return t('product.disponible');
};

export default function ComparadorModal() {
  const compareCtx = useContext(CompareContext) || {};
  const { items = [], isOpen = false, closeCompare, removeFromCompare, clearCompare } = compareCtx;
  const { lang, t } = useIdioma();
  const dialogRef = useRef(null);

  useDialogoModal(isOpen && items.length > 0, dialogRef, () => closeCompare?.());

  useEffect(() => {
    if (!isOpen || items.length === 0) return undefined;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, items.length]);

  if (!isOpen || items.length === 0) return null;

  return createPortal(
    <div
      className="comparador-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCompare?.();
      }}
    >
      <div
        ref={dialogRef}
        className="comparador-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="comparador-modal-title"
        tabIndex={-1}
      >
        <div className="comparador-modal-header">
          <div>
            <h2 id="comparador-modal-title" className="comparador-modal-title font-display">
              {t('compare.titulo', { count: items.length })}
            </h2>
            {items.length < 2 && (
              <p className="comparador-modal-hint">{t('compare.hint')}</p>
            )}
          </div>
          <div className="comparador-modal-header-actions">
            <button
              type="button"
              className="comparador-btn-secundario"
              onClick={() => clearCompare?.()}
            >
              {t('compare.vaciar')}
            </button>
            <button
              type="button"
              className="comparador-cerrar"
              onClick={() => closeCompare?.()}
              aria-label={t('compare.cerrar')}
            >
              ×
            </button>
          </div>
        </div>

        <div className="comparador-tabla-wrap">
          <table className="comparador-tabla">
            <thead>
              <tr>
                <th scope="col" className="comparador-col-atributo">{t('compare.caracteristica')}</th>
                {items.map((mueble) => {
                  const foto = mueble.imagenes?.length ? miniatura(mueble.imagenes[0]) : PLACEHOLDER_IMG;
                  const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);
                  return (
                    <th key={mueble.id} scope="col" className="comparador-col-pieza">
                      <div className="comparador-pieza-cabecera">
                        <img
                          src={foto}
                          alt={nombrePieza || t('compare.piezaFallback')}
                          className="comparador-pieza-foto"
                          width="96"
                          height="96"
                        />
                        <span className="comparador-pieza-nombre font-display">{nombrePieza}</span>
                        <button
                          type="button"
                          className="comparador-quitar-pieza"
                          onClick={() => removeFromCompare?.(mueble.id)}
                          aria-label={t('compare.quitarModalAria', { nombre: nombrePieza })}
                        >
                          {t('compare.quitar')}
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('compare.referencia')}</th>
                {items.map((m) => (
                  <td key={m.id} className="comparador-celda-mono">{m.referencia || '—'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.precioAlquiler')}</th>
                {items.map((m) => (
                  <td key={m.id} className="comparador-celda-precio">{textoPrecioComparador(m, lang, t)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.stock')}</th>
                {items.map((m) => (
                  <td key={m.id}>{textoStockComparador(m, t)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.medidas')}</th>
                {items.map((m) => (
                  <td key={m.id}>{m.medidas?.trim() || extraerMedidas(m.descripcion)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.material')}</th>
                {items.map((m) => (
                  <td key={m.id}>{traducirCampoMueble(m, 'material', lang)?.trim() || '—'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.epoca')}</th>
                {items.map((m) => (
                  <td key={m.id}>{traducirCampoMueble(m, 'epoca', lang)?.trim() || '—'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.disponibilidad')}</th>
                {items.map((m) => (
                  <td key={m.id}>{textoDisponibilidad(m, t)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('compare.ficha')}</th>
                {items.map((m) => (
                  <td key={m.id}>
                    <Link
                      to={rutaMueble(m)}
                      className="comparador-link-ficha"
                      onClick={() => closeCompare?.()}
                    >
                      {t('compare.verFicha')}
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>,
    document.body
  );
}
