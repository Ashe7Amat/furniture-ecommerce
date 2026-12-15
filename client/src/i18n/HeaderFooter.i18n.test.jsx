import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, within, fireEvent } from '@testing-library/react';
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

const renderLayout = async () => {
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
};

describe('Selector desplegable de idioma ES / CA / EN / FR en Header, Footer y CartDrawer', () => {
  it('cambia la interfaz entre español, catalán, inglés y francés desde el desplegable', async () => {
    const user = userEvent.setup();
    await renderLayout();

    expect(api.getCategorias).toHaveBeenCalled();
    expect(screen.getByText('¿Qué estás buscando?')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Visítanos' })).toBeInTheDocument();
    expect(screen.getByText('Tu cesta está vacía')).toBeInTheDocument();

    const trigger = () => document.querySelector('.lang-dropdown-btn');
    expect(trigger()).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(trigger()).toHaveTextContent('ES');

    // Abrir y cambiar a Inglés
    await user.click(trigger());
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getAllByRole('option')).toHaveLength(4);

    await user.click(within(listbox).getByRole('option', { name: /English/i }));
    expect(document.documentElement.lang).toBe('en');
    expect(trigger()).toHaveTextContent('EN');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByText('What are you looking for?')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Visit us' })).toBeInTheDocument();
    expect(screen.getByText('Your bag is empty')).toBeInTheDocument();

    // Abrir y cambiar a Catalán
    await user.click(trigger());
    await user.click(screen.getByRole('option', { name: /Català/i }));
    expect(document.documentElement.lang).toBe('ca');
    expect(trigger()).toHaveTextContent('CA');
    expect(screen.getByText('Què estàs cercant?')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Visita’ns' })).toBeInTheDocument();
    expect(screen.getByText('La teva cistella és buida')).toBeInTheDocument();

    // Abrir y cambiar a Francés
    await user.click(trigger());
    await user.click(screen.getByRole('option', { name: /Français/i }));
    expect(document.documentElement.lang).toBe('fr');
    expect(trigger()).toHaveTextContent('FR');
    expect(screen.getByText('Que recherchez-vous ?')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Nous rendre visite' })).toBeInTheDocument();
    expect(screen.getByText('Votre panier est vide')).toBeInTheDocument();
  });

  it('cierra el desplegable con Escape y al hacer clic fuera, y permite cambiar desde el menú móvil', async () => {
    const user = userEvent.setup();
    await renderLayout();

    const trigger = document.querySelector('.lang-dropdown-btn');
    await user.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    // Selector compacto dentro del menú lateral móvil
    const mobileLang = document.querySelector('.mega-menu-lang');
    await user.click(within(mobileLang).getByRole('button', { name: 'Cambiar idioma a francés' }));
    expect(document.documentElement.lang).toBe('fr');
  });
});
