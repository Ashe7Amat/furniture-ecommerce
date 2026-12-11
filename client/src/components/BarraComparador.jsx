import { useContext } from 'react';
import { CompareContext } from '../context/CompareContext';
import { PLACEHOLDER_IMG, miniatura } from '../utils/images';
import ComparadorModal from './ComparadorModal';
import '../styles/Comparador.css';

export default function BarraComparador() {
  const compareCtx = useContext(CompareContext) || {};
  const {
    items = [],
    maxItems = 3,
    isOpen = false,
    openCompare,
    removeFromCompare,
    clearCompare
  } = compareCtx;

  if (items.length === 0 && !isOpen) return null;

  return (
    <>
      {items.length > 0 && (
        <aside className="barra-comparador" role="region" aria-label="Comparador de piezas">
          <div className="barra-comparador-contenido">
            <div className="barra-comparador-piezas">
              <span className="barra-comparador-contador">
                Comparar ({items.length}/{maxItems})
              </span>
              <ul className="barra-comparador-lista">
                {items.map((mueble) => {
                  const foto = mueble.imagenes?.length ? miniatura(mueble.imagenes[0]) : PLACEHOLDER_IMG;
                  return (
                    <li key={mueble.id} className="barra-comparador-item">
                      <img src={foto} alt="" className="barra-comparador-thumb" width="32" height="32" />
                      <span className="barra-comparador-nombre">{mueble.nombre}</span>
                      <button
                        type="button"
                        className="barra-comparador-quitar"
                        onClick={() => removeFromCompare?.(mueble.id)}
                        aria-label={`Quitar ${mueble.nombre}`}
                      >
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="barra-comparador-acciones">
              <button
                type="button"
                className="comparador-btn-secundario"
                onClick={() => clearCompare?.()}
              >
                Vaciar
              </button>
              <button
                type="button"
                className="comparador-btn-primario"
                onClick={() => openCompare?.()}
              >
                {`Comparar (${items.length})`}
              </button>
            </div>
          </div>
        </aside>
      )}
      <ComparadorModal />
    </>
  );
}
