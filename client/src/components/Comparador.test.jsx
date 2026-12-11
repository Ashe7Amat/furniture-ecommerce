import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CompareProvider, CompareContext } from '../context/CompareContext';
import { ToastContext } from '../context/ToastContext';
import BarraComparador from './BarraComparador';
import ProductCard from './ProductCard';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';

const PIEZA_1 = {
  id: 'p1',
  nombre: 'Aparador nórdico',
  referencia: 'NAV-APA-001',
  precio_venta: 850,
  precio_alquiler_dia: 35,
  stock: 2,
  medidas: '150 x 45 x 80 cm',
  material: 'Teca',
  epoca: 'Años 60',
  estado: 'disponible',
  imagenes: ['https://img.test/p1.jpg']
};

const PIEZA_2 = {
  id: 'p2',
  nombre: 'Butaca terciopelo',
  referencia: 'NAV-BUT-002',
  precio_venta: null,
  precio_alquiler_dia: 20,
  stock: 0,
  descripcion: 'Tapizada 75 x 70 x 82 cm',
  material: '',
  epoca: '',
  estado: 'alquilado',
  imagenes: []
};

const PIEZA_3 = {
  id: 'p3',
  nombre: 'Espejo sol',
  estado: 'vendido',
  imagenes: []
};

const montarConComparador = (piezas = [PIEZA_1, PIEZA_2, PIEZA_3]) => {
  const showToast = vi.fn();
  render(
    <MemoryRouter>
      <ToastContext.Provider value={{ showToast }}>
        <CartContext.Provider value={{ addToCart: vi.fn() }}>
          <FavoritesContext.Provider value={{ favorites: [], toggleFavorite: vi.fn(), isFavorite: () => false }}>
            <CompareProvider>
              {piezas.map((p) => (
                <ProductCard key={p.id} mueble={p} />
              ))}
              <BarraComparador />
            </CompareProvider>
          </FavoritesContext.Provider>
        </CartContext.Provider>
      </ToastContext.Provider>
    </MemoryRouter>
  );
  return { showToast };
};

describe('BarraComparador y ComparadorModal', () => {
  it('no se muestra sin piezas seleccionadas y es tolerante sin CompareProvider', () => {
    const { container } = render(
      <MemoryRouter>
        <BarraComparador />
      </MemoryRouter>
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('permite seleccionar hasta 3 piezas desde ProductCard, abrir la tabla comparativa y quitar piezas', async () => {
    const user = userEvent.setup();
    const { showToast } = montarConComparador([
      PIEZA_1,
      PIEZA_2,
      PIEZA_3,
      { id: 'p4', nombre: 'Mesita auxiliar', estado: 'disponible', imagenes: [] }
    ]);

    const botonesComparar = screen.getAllByRole('button', { name: /Comparar / });
    await user.click(botonesComparar[0]);
    expect(screen.getByRole('region', { name: 'Comparador de piezas' })).toBeInTheDocument();
    expect(screen.getByText('Comparar (1/3)')).toBeInTheDocument();

    // Con 1 pieza muestra pista al abrir
    await user.click(screen.getByRole('button', { name: 'Comparar (1)' }));
    const modal1 = screen.getByRole('dialog');
    expect(within(modal1).getByText('Añade hasta 3 piezas para compararlas lado a lado.')).toBeInTheDocument();
    await user.click(within(modal1).getByRole('button', { name: 'Cerrar comparador' }));

    // Añadir 2ª y 3ª pieza y probar límite de 3
    await user.click(botonesComparar[1]);
    await user.click(botonesComparar[2]);
    expect(screen.getByText('Comparar (3/3)')).toBeInTheDocument();

    await user.click(botonesComparar[3]);
    expect(showToast).toHaveBeenCalledWith('Puedes comparar un máximo de 3 piezas a la vez.', 'warning');

    // Abrir comparador con 3 piezas
    await user.click(screen.getByRole('button', { name: 'Comparar (3)' }));
    const modal = screen.getByRole('dialog');
    expect(within(modal).getByRole('heading', { name: 'Comparar piezas (3)' })).toBeInTheDocument();
    expect(within(modal).getByText('NAV-APA-001')).toBeInTheDocument();
    expect(within(modal).getByText('850 € · Alq. 35 €/día')).toBeInTheDocument();
    expect(within(modal).getByText('2 uds.')).toBeInTheDocument();
    expect(within(modal).getByText('150 x 45 x 80 cm')).toBeInTheDocument();
    expect(within(modal).getByText('Teca')).toBeInTheDocument();
    expect(within(modal).getByText('Años 60')).toBeInTheDocument();
    expect(within(modal).getByText('Disponible')).toBeInTheDocument();

    // Pieza 2 (alquilada, stock 0 -> Agotado, medidas extraídas de descripción)
    expect(within(modal).getByText('20 €/día')).toBeInTheDocument();
    expect(within(modal).getAllByText('0 uds.')).toHaveLength(2);
    expect(within(modal).getByText('75 x 70 x 82 cm')).toBeInTheDocument();
    expect(within(modal).getAllByText('Agotado').length).toBeGreaterThanOrEqual(1);

    // Enlaces a ficha
    const enlaces = within(modal).getAllByRole('link', { name: 'Ver ficha →' });
    expect(enlaces[0]).toHaveAttribute('href', '/mueble/aparador-nordico-p1');

    // Quitar una pieza dentro del modal
    await user.click(within(modal).getByRole('button', { name: 'Quitar Aparador nórdico del comparador' }));
    expect(within(modal).getByRole('heading', { name: 'Comparar piezas (2)' })).toBeInTheDocument();

    // Vaciar todo cierra el modal y oculta la barra
    await user.click(within(modal).getByRole('button', { name: 'Vaciar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Comparador de piezas' })).not.toBeInTheDocument();
  });

  it('cierra al hacer clic en el fondo oscuro (overlay) o quitar desde la barra', async () => {
    const user = userEvent.setup();
    montarConComparador([PIEZA_1, PIEZA_2]);

    const botonesComparar = screen.getAllByRole('button', { name: /Comparar / });
    await user.click(botonesComparar[0]);
    await user.click(botonesComparar[1]);

    await user.click(screen.getByRole('button', { name: 'Quitar Aparador nórdico' }));
    expect(screen.getByText('Comparar (1/3)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Comparar (1)' }));
    const overlay = document.querySelector('.comparador-overlay');
    await user.click(overlay);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Comparar (1)' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Comparar (1)' }));
    await user.click(screen.getByRole('link', { name: 'Ver ficha →' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Vaciar' }));
    expect(screen.queryByRole('region', { name: 'Comparador de piezas' })).not.toBeInTheDocument();
  });

  it('muestra estado Alquilado cuando estado es alquilado y stock > 0', () => {
    render(
      <MemoryRouter>
        <CompareContext.Provider
          value={{
            items: [{ ...PIEZA_2, stock: 1 }],
            isOpen: true,
            closeCompare: vi.fn(),
            removeFromCompare: vi.fn(),
            clearCompare: vi.fn()
          }}
        >
          <BarraComparador />
        </CompareContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText('Alquilado')).toBeInTheDocument();
    expect(screen.getByText('1 ud.')).toBeInTheDocument();
  });
});
