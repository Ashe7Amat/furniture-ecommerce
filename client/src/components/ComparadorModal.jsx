import { useContext, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { CompareContext } from '../context/CompareContext';
import useDialogoModal from '../utils/useDialogoModal';
import { formatPrice, textoPrecio } from '../utils/format';
import { PLACEHOLDER_IMG, miniatura } from '../utils/images';
import { extraerMedidas } from '../utils/medidas';
import '../styles/Comparador.css';

const textoPrecioComparador = (mueble) => {
  const venta = Number(mueble.precio_venta) > 0 ? `${formatPrice(mueble.precio_venta)} €` : null;
  const alquiler = Number(mueble.precio_alquiler_dia) > 0 ? `${formatPrice(mueble.precio_alquiler_dia)} €/día` : null;
  if (venta && alquiler) return `${venta} · Alq. ${alquiler}`;
  return textoPrecio(mueble);
};

const textoStockComparador = (mueble) => {
  const cantidad = mueble.stock != null ? Math.max(0, Number(mueble.stock)) : (mueble.estado === 'vendido' ? 0 : 1);
  return cantidad === 1 ? '1 ud.' : `${cantidad} uds.`;
};

const textoDisponibilidad = (mueble) => {
  if (mueble.estado === 'vendido' || mueble.stock === 0) return 'Agotado';
  if (mueble.estado === 'alquilado') return 'Alquilado';
  return 'Disponible';
};

export default function ComparadorModal() {
  const compareCtx = useContext(CompareContext) || {};
  const { items = [], isOpen = false, closeCompare, removeFromCompare, clearCompare } = compareCtx;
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
              Comparar piezas ({items.length})
            </h2>
            {items.length < 2 && (
              <p className="comparador-modal-hint">Añade hasta 3 piezas para compararlas lado a lado.</p>
            )}
          </div>
          <div className="comparador-modal-header-actions">
            <button
              type="button"
              className="comparador-btn-secundario"
              onClick={() => clearCompare?.()}
            >
              Vaciar
            </button>
            <button
              type="button"
              className="comparador-cerrar"
              onClick={() => closeCompare?.()}
              aria-label="Cerrar comparador"
            >
              ×
            </button>
          </div>
        </div>

        <div className="comparador-tabla-wrap">
          <table className="comparador-tabla">
            <thead>
              <tr>
                <th scope="col" className="comparador-col-atributo">Característica</th>
                {items.map((mueble) => {
                  const foto = mueble.imagenes?.length ? miniatura(mueble.imagenes[0]) : PLACEHOLDER_IMG;
                  return (
                    <th key={mueble.id} scope="col" className="comparador-col-pieza">
                      <div className="comparador-pieza-cabecera">
                        <img
                          src={foto}
                          alt={mueble.nombre || 'Pieza'}
                          className="comparador-pieza-foto"
                          width="96"
                          height="96"
                        />
                        <span className="comparador-pieza-nombre font-display">{mueble.nombre}</span>
                        <button
                          type="button"
                          className="comparador-quitar-pieza"
                          onClick={() => removeFromCompare?.(mueble.id)}
                          aria-label={`Quitar ${mueble.nombre} del comparador`}
                        >
                          Quitar
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Referencia</th>
                {items.map((m) => (
                  <td key={m.id} className="comparador-celda-mono">{m.referencia || '—'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Precio / Alquiler</th>
                {items.map((m) => (
                  <td key={m.id} className="comparador-celda-precio">{textoPrecioComparador(m)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Stock</th>
                {items.map((m) => (
                  <td key={m.id}>{textoStockComparador(m)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Medidas</th>
                {items.map((m) => (
                  <td key={m.id}>{m.medidas?.trim() || extraerMedidas(m.descripcion)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Material</th>
                {items.map((m) => (
                  <td key={m.id}>{m.material?.trim() || '—'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Época</th>
                {items.map((m) => (
                  <td key={m.id}>{m.epoca?.trim() || '—'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Disponibilidad</th>
                {items.map((m) => (
                  <td key={m.id}>{textoDisponibilidad(m)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Ficha</th>
                {items.map((m) => (
                  <td key={m.id}>
                    <Link
                      to={`/mueble/${m.id}`}
                      className="comparador-link-ficha"
                      onClick={() => closeCompare?.()}
                    >
                      Ver ficha →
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
