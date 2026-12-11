import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { leerStock, stockDe } from './saludCatalogo';

// Celda de stock del inventario editable en línea, siguiendo el mismo patrón que PrecioEditable:
// doble clic o lápiz abre el campo; Intro o blur guardan; Escape cancela.
const StockEditable = ({ valor, etiqueta, onGuardar, onInvalido }) => {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(undefined);
  const resuelto = useRef(false);

  useEffect(() => setGuardado(undefined), [valor]);
  const actual = stockDe(guardado !== undefined ? guardado : valor);

  const empezar = () => {
    resuelto.current = false;
    setTexto(String(actual));
    setEditando(true);
  };

  const cancelar = () => {
    resuelto.current = true;
    setEditando(false);
  };

  const terminar = async () => {
    if (resuelto.current) return;
    resuelto.current = true;
    const leido = leerStock(texto);
    if (leido.error) {
      onInvalido(leido.error);
      setEditando(false);
      return;
    }
    if (leido.valor === actual) {
      setEditando(false);
      return;
    }
    setGuardando(true);
    const ok = await onGuardar(leido.valor);
    setGuardando(false);
    setEditando(false);
    if (ok) setGuardado(leido.valor);
  };

  if (editando) {
    return (
      <input
        type="number"
        min="0"
        max="9999"
        step="1"
        className="inv-precio-input inv-stock-input"
        aria-label={etiqueta}
        value={texto}
        disabled={guardando}
        autoFocus
        onFocus={(e) => e.target.select()}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={terminar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            terminar();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelar();
          }
        }}
      />
    );
  }

  return (
    <span className="inv-stock">
      <span
        className={`inv-stock-valor${actual === 0 ? ' is-agotado' : ''}`}
        onDoubleClick={empezar}
        title={`${etiqueta}: doble clic para editar`}
      >
        {`${actual} ${actual === 1 ? 'ud.' : 'uds.'}`}
      </span>
      <button
        type="button"
        className="inv-precio-lapiz"
        onClick={empezar}
        aria-label={`Editar ${etiqueta.charAt(0).toLowerCase()}${etiqueta.slice(1)}`}
      >
        <Icon name="pencil" />
      </button>
    </span>
  );
};

export default StockEditable;
