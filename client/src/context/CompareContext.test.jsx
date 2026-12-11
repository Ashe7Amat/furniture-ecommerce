import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext } from 'react';
import { CompareProvider, CompareContext, MAX_COMPARAR } from './CompareContext';
import { ToastContext } from './ToastContext';

const PIEZAS = [
  { id: '1', nombre: 'Silla A' },
  { id: '2', nombre: 'Mesa B' },
  { id: '3', nombre: 'Lámpara C' },
  { id: '4', nombre: 'Aparador D' }
];

const Consumidor = () => {
  const { items, isOpen, isInCompare, addToCompare, removeFromCompare, toggleCompare, clearCompare, openCompare, closeCompare } =
    useContext(CompareContext);

  return (
    <div>
      <span data-testid="count">{items.length}</span>
      <span data-testid="open">{String(isOpen)}</span>
      <span data-testid="in-1">{String(isInCompare('1'))}</span>
      <button onClick={() => addToCompare(PIEZAS[0])}>Add 1</button>
      <button onClick={() => addToCompare(PIEZAS[1])}>Add 2</button>
      <button onClick={() => addToCompare(PIEZAS[2])}>Add 3</button>
      <button onClick={() => addToCompare(PIEZAS[3])}>Add 4</button>
      <button onClick={() => addToCompare(null)}>Add null</button>
      <button onClick={() => toggleCompare(PIEZAS[0])}>Toggle 1</button>
      <button onClick={() => toggleCompare(null)}>Toggle null</button>
      <button onClick={() => removeFromCompare('1')}>Remove 1</button>
      <button onClick={openCompare}>Open</button>
      <button onClick={closeCompare}>Close</button>
      <button onClick={clearCompare}>Clear</button>
    </div>
  );
};

describe('CompareContext', () => {
  it('permite añadir hasta 3 piezas, avisa con Toast al pasar el límite y soporta toggle/remove/clear', async () => {
    const user = userEvent.setup();
    const showToast = vi.fn();

    render(
      <ToastContext.Provider value={{ showToast }}>
        <CompareProvider>
          <Consumidor />
        </CompareProvider>
      </ToastContext.Provider>
    );

    expect(MAX_COMPARAR).toBe(3);
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    // No abre si está vacío
    await user.click(screen.getByText('Open'));
    expect(screen.getByTestId('open')).toHaveTextContent('false');

    await user.click(screen.getByText('Add null'));
    await user.click(screen.getByText('Toggle null'));
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    await user.click(screen.getByText('Add 1'));
    await user.click(screen.getByText('Add 1')); // duplicado ignorado
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(screen.getByTestId('in-1')).toHaveTextContent('true');

    await user.click(screen.getByText('Add 2'));
    await user.click(screen.getByText('Add 3'));
    expect(screen.getByTestId('count')).toHaveTextContent('3');

    await user.click(screen.getByText('Add 4'));
    expect(screen.getByTestId('count')).toHaveTextContent('3');
    expect(showToast).toHaveBeenCalledWith('Puedes comparar un máximo de 3 piezas a la vez.', 'warning');

    await user.click(screen.getByText('Open'));
    expect(screen.getByTestId('open')).toHaveTextContent('true');

    await user.click(screen.getByText('Close'));
    expect(screen.getByTestId('open')).toHaveTextContent('false');

    await user.click(screen.getByText('Toggle 1'));
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    expect(screen.getByTestId('in-1')).toHaveTextContent('false');

    await user.click(screen.getByText('Toggle 1'));
    expect(screen.getByTestId('count')).toHaveTextContent('3');

    await user.click(screen.getByText('Open'));
    await user.click(screen.getByText('Clear'));
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    expect(screen.getByTestId('open')).toHaveTextContent('false');

    // Quitar la última pieza cierra el modal automáticamente
    await user.click(screen.getByText('Add 1'));
    await user.click(screen.getByText('Open'));
    expect(screen.getByTestId('open')).toHaveTextContent('true');
    await user.click(screen.getByText('Remove 1'));
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    expect(screen.getByTestId('open')).toHaveTextContent('false');
  });
});
