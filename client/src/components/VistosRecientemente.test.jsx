import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VistosRecientemente from './VistosRecientemente';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';
import { getMuebles } from '../services/api';
import { registrarVistoRecientemente } from '../utils/vistosRecientemente';

vi.mock('../services/api');

const MUEBLES = [
  { id: 'm1', nombre: 'Silla Windsor', estado: 'disponible', imagenes: [] },
  { id: 'm2', nombre: 'Mesa de centro', estado: 'disponible', imagenes: [] },
  { id: 'm3', nombre: 'Lámpara latón', estado: 'alquilado', imagenes: [] }
];

const montar = (props = {}) =>
  render(
    <MemoryRouter>
      <CartContext.Provider value={{ addToCart: vi.fn() }}>
        <FavoritesContext.Provider value={{ favorites: [], toggleFavorite: vi.fn(), isFavorite: () => false }}>
          <VistosRecientemente {...props} />
        </FavoritesContext.Provider>
      </CartContext.Provider>
    </MemoryRouter>
  );

describe('VistosRecientemente', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('no renderiza nada ni llama a la API cuando no hay piezas vistas', () => {
    const { container } = montar();
    expect(container).toBeEmptyDOMElement();
    expect(getMuebles).not.toHaveBeenCalled();
  });

  it('usa el catálogo recibido por props y respeta el orden reciente excluyendo la pieza actual', () => {
    registrarVistoRecientemente('m1');
    registrarVistoRecientemente('m2');
    registrarVistoRecientemente('m3');

    montar({ excluirId: 'm2', muebles: MUEBLES });

    expect(getMuebles).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 2, name: 'Vistos recientemente' })).toBeInTheDocument();
    const titulos = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titulos).toEqual(['Lámpara latón', 'Silla Windsor']);
  });

  it('carga los muebles desde getMuebles cuando no recibe props muebles', async () => {
    registrarVistoRecientemente('m1');
    registrarVistoRecientemente('m2');
    getMuebles.mockResolvedValue(MUEBLES);

    montar({ excluirId: 'm1' });

    expect(await screen.findByRole('heading', { level: 3, name: 'Mesa de centro' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Silla Windsor' })).not.toBeInTheDocument();
  });

  it('maneja errores de getMuebles sin romper', async () => {
    registrarVistoRecientemente('m1');
    getMuebles.mockRejectedValue(new Error('sin red'));

    const { container } = montar();
    await new Promise((r) => setTimeout(r, 10));
    expect(container).toBeEmptyDOMElement();
  });
});
