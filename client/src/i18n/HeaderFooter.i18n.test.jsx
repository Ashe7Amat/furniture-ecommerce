import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';
import Header from '../components/Header';
import Footer from '../components/Footer';
import CartDrawer from '../components/CartDrawer';
import * as api from '../services/api';

vi.mock('../services/api', () => ({
  getCategorias: vi.fn().mockResolvedValue([]),
  getMuebles: vi.fn().mockResolvedValue([]),
  suscribirNewsletter: vi.fn(),
  crearSesionPago: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'es';
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});

describe('Selector de idioma ES · EN · CA en Header, Footer y CartDrawer', () => {
  it('cambia la interfaz entre español, inglés y catalán', async () => {
    const user = userEvent.setup();
    await act(async () => {
      render(
        <LanguageProvider>
          <MemoryRouter>
            <AuthContext.Provider value={{ user: null, logout: vi.fn(), login: vi.fn(), loading: false }}>
              <ToastContext.Provider value={{ showToast: vi.fn() }}>
                <FavoritesContext.Provider value={{ favorites: [], toggleFavorite: vi.fn(), isFavorite: () => false }}>
                  <CartContext.Provider
                    value={{
                      isCartOpen: true,
                      toggleCart: vi.fn(),
                      cartItems: [],
                      removeFromCart: vi.fn(),
                      updateQuantity: vi.fn(),
                      cartTotal: 0,
                      validateCart: vi.fn().mockResolvedValue(true),
                      hayLineasSinPrecio: false,
                    }}
                  >
                    <Header />
                    <Footer />
                    <CartDrawer />
                  </CartContext.Provider>
                </FavoritesContext.Provider>
              </ToastContext.Provider>
            </AuthContext.Provider>
          </MemoryRouter>
        </LanguageProvider>
      );
    });

    expect(api.getCategorias).toHaveBeenCalled();
    expect(screen.getByText('¿Qué estás buscando?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suscribirme' })).toBeInTheDocument();
    expect(screen.getByText('Tu cesta está vacía')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cambiar idioma a inglés' }));
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByText('What are you looking for?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subscribe' })).toBeInTheDocument();
    expect(screen.getByText('Your bag is empty')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch language to Catalan' }));
    expect(document.documentElement.lang).toBe('ca');
    expect(screen.getByText('Què estàs cercant?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subscriure’m' })).toBeInTheDocument();
    expect(screen.getByText('La teva cistella és buida')).toBeInTheDocument();
  });
});
