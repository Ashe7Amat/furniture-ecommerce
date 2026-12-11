import { createContext, useContext, useState } from 'react';
import { ToastContext } from './ToastContext';

export const MAX_COMPARAR = 3;

export const CompareContext = createContext(null);

export const CompareProvider = ({ children }) => {
  const toastCtx = useContext(ToastContext);
  const [items, setItems] = useState([]);
  const [isOpen, setIsOpen] = useState(false);

  const isInCompare = (id) => items.some((m) => m.id === id);

  const addToCompare = (mueble) => {
    if (!mueble?.id) return;
    if (isInCompare(mueble.id)) return;
    if (items.length >= MAX_COMPARAR) {
      toastCtx?.showToast?.(`Puedes comparar un máximo de ${MAX_COMPARAR} piezas a la vez.`, 'warning');
      return;
    }
    setItems((prev) =>
      prev.some((m) => m.id === mueble.id) || prev.length >= MAX_COMPARAR ? prev : [...prev, mueble]
    );
  };

  const removeFromCompare = (id) => {
    setItems((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (next.length === 0) setIsOpen(false);
      return next;
    });
  };

  const toggleCompare = (mueble) => {
    if (!mueble?.id) return;
    if (isInCompare(mueble.id)) {
      removeFromCompare(mueble.id);
    } else {
      addToCompare(mueble);
    }
  };

  const clearCompare = () => {
    setItems([]);
    setIsOpen(false);
  };

  const openCompare = () => {
    if (items.length > 0) setIsOpen(true);
  };

  const closeCompare = () => setIsOpen(false);

  return (
    <CompareContext.Provider
      value={{
        items,
        maxItems: MAX_COMPARAR,
        isOpen,
        openCompare,
        closeCompare,
        addToCompare,
        removeFromCompare,
        toggleCompare,
        clearCompare,
        isInCompare
      }}
    >
      {children}
    </CompareContext.Provider>
  );
};
