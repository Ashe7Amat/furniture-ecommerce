import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Header from './Header';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';
import { getCategorias, getMuebles } from '../services/api';
import { BRAND } from '../theme/brand.config';

// getCategorias/getMuebles llaman a fetch contra la API real -- se mockean siempre, igual
// que Stripe/Resend/Supabase en el servidor.
vi.mock('../services/api', () => ({
  getCategorias: vi.fn().mockResolvedValue([]),
  getMuebles: vi.fn().mockResolvedValue([])
}));

// Muestra la ruta actual como texto, para comprobar los navigate() del Header (logout,
// resultados de búsqueda) sin tener que mockear react-router-dom.
// La query (?categoria=…&orden=…) va aparte, en data-busqueda, para no cambiar el texto que miran los demás tests.
const MarcadorDeRuta = () => {
  const { pathname, search } = useLocation();
  return <span data-testid="ruta-actual" data-busqueda={decodeURIComponent(search)}>{pathname}</span>;
};

const renderHeader = async ({
  user = null,
  logout = vi.fn(),
  showToast = vi.fn(),
  favorites = [],
  cartItems = [],
  toggleCart = vi.fn(),
  ruta = '/'
} = {}) => {
  let utils;
  // El Header carga las categorías al montar (getCategorias().then(...)); se envuelve en un
  // act async para que esa promesa (ya resuelta, mockeada) se asiente antes de comprobar nada.
  await act(async () => {
    utils = render(
      <MemoryRouter initialEntries={[ruta]}>
        <AuthContext.Provider value={{ user, logout, login: vi.fn(), loading: false }}>
          <ToastContext.Provider value={{ showToast }}>
            <FavoritesContext.Provider value={{ favorites, toggleFavorite: vi.fn(), isFavorite: () => false }}>
              <CartContext.Provider value={{ cartItems, toggleCart }}>
                <Routes>
                  <Route path="*" element={<><Header /><MarcadorDeRuta /></>} />
                </Routes>
              </CartContext.Provider>
            </FavoritesContext.Provider>
          </ToastContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );
  });
  return { ...utils, showToast, logout, toggleCart };
};

beforeEach(() => {
  localStorage.clear();
  // jsdom no implementa matchMedia -- lo necesita el estado inicial del tema.
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  getCategorias.mockResolvedValue([]);
  getMuebles.mockResolvedValue([]);
});

// La clave del tema elegido en localStorage (nave5Theme en Nave 5)
const CLAVE_TEMA = `${BRAND.idInterno}Theme`;

describe('Header — logotipo', () => {
  it('el logo de la marca (el dibujo o el nombre corto, sin "Barcelona") lleva al inicio', async () => {
    await renderHeader({ ruta: '/catalogo' });
    // Uno en la cabecera y otro en el menú lateral, los dos con el mismo nombre accesible.
    const logos = screen.getAllByRole('link', { name: `${BRAND.nombreCorto}, ir al inicio` });
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      expect(logo).toHaveAttribute('href', '/');
      expect(logo.querySelector('.logo-svg')).toHaveAttribute('aria-hidden', 'true');
      // Nave 5 lleva el dibujo (SVG sin texto); una marca sin dibujo, su nombre corto
      if (BRAND.logo === 'dibujo') {
        expect(logo.querySelector('svg.logo-svg')).toBeInTheDocument();
        expect(logo.textContent).toBe('');
      } else {
        expect(logo.textContent).toBe(BRAND.nombreCorto);
      }
    }
    expect(screen.queryByText(BRAND.nombre)).not.toBeInTheDocument();
  });
});

describe('Header — sesión', () => {
  it('sin usuario logueado, muestra el enlace a "Cuenta" (login), no un nombre', async () => {
    await renderHeader({ user: null });
    expect(screen.getByRole('link', { name: 'Cuenta' })).toHaveAttribute('href', '/login');
    expect(screen.queryByText(/^Hola,/)).not.toBeInTheDocument();
  });

  it('con usuario logueado con nombre, saluda por el nombre', async () => {
    await renderHeader({ user: { email: 'ana@example.com', nombre: 'Ana', rol: 'cliente' } });
    expect(screen.getByText('Hola, Ana')).toBeInTheDocument();
  });

  it('con usuario logueado sin nombre, saluda con la parte del email antes de la @', async () => {
    await renderHeader({ user: { email: 'buyer99@example.com', rol: 'cliente' } });
    expect(screen.getByText('Hola, buyer99')).toBeInTheDocument();
  });

  it('el menú de cuenta muestra "Panel Admin" solo si el usuario es admin', async () => {
    const user = userEvent.setup();
    await renderHeader({ user: { email: 'a@a.com', nombre: 'Admin', rol: 'admin' } });

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    expect(screen.getByText('Panel Admin')).toBeInTheDocument();
  });

  it('sin rol admin, el menú de cuenta no ofrece "Panel Admin"', async () => {
    const user = userEvent.setup();
    await renderHeader({ user: { email: 'c@c.com', nombre: 'Cliente', rol: 'cliente' } });

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    expect(screen.queryByText('Panel Admin')).not.toBeInTheDocument();
  });

  it('"Cerrar Sesión" llama a logout(), avisa con un toast y navega al inicio', async () => {
    const user = userEvent.setup();
    const { showToast, logout } = await renderHeader({
      user: { email: 'c@c.com', nombre: 'Cliente', rol: 'cliente' },
      ruta: '/cuenta'
    });

    await user.click(screen.getByRole('button', { name: 'Cuenta' }));
    await user.click(screen.getByText('Cerrar Sesión'));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(expect.stringContaining('Sesión cerrada'), 'success');
    expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/');
  });
});

describe('Header — favoritos y cesta', () => {
  it('sin favoritos, no muestra la insignia', async () => {
    await renderHeader({ favorites: [] });
    const enlace = screen.getByRole('link', { name: 'Favoritos' });
    expect(within(enlace).queryByText(/^\d+$/)).not.toBeInTheDocument();
  });

  it('con favoritos, muestra la insignia con la cantidad', async () => {
    await renderHeader({ favorites: ['m1', 'm2'] });
    expect(within(screen.getByRole('link', { name: 'Favoritos' })).getByText('2')).toBeInTheDocument();
  });

  it('con la cesta vacía, no muestra la insignia', async () => {
    await renderHeader({ cartItems: [] });
    expect(within(screen.getByRole('button', { name: 'Cesta' })).queryByText(/^\d+$/)).not.toBeInTheDocument();
  });

  it('con productos en la cesta, muestra la cantidad y el clic llama a toggleCart', async () => {
    const user = userEvent.setup();
    const { toggleCart } = await renderHeader({ cartItems: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });

    const boton = screen.getByRole('button', { name: 'Carrito, 3 artículos' });
    expect(within(boton).getByText('3')).toBeInTheDocument();

    await user.click(boton);
    expect(toggleCart).toHaveBeenCalledTimes(1);
  });
});

describe('Header — tema claro/oscuro', () => {
  it('sin tema guardado ni preferencia del sistema, arranca en modo claro', async () => {
    await renderHeader();
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('con "dark" guardado en localStorage, arranca en modo oscuro', async () => {
    localStorage.setItem(CLAVE_TEMA, 'dark');
    await renderHeader();
    expect(screen.getByRole('button', { name: 'Cambiar a modo claro' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('al pulsar el botón de tema, cambia de claro a oscuro y lo guarda en localStorage', async () => {
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }));

    expect(screen.getByRole('button', { name: 'Cambiar a modo claro' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('dark');
  });
});

describe('Header — buscador', () => {
  it('al abrir el buscador, carga el catálogo una sola vez', async () => {
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByText('¿Qué estás buscando?'));

    expect(getMuebles).toHaveBeenCalledTimes(1);
  });

  it('filtra los resultados por nombre sin distinguir mayúsculas, y al elegir uno navega a su ficha', async () => {
    getMuebles.mockResolvedValue([
      { id: 'm1', nombre: 'Silla de roble', categoria: 'Sillas', precio_venta: 90 },
      { id: 'm2', nombre: 'Mesa de centro', categoria: 'Mesas', precio_venta: 120 }
    ]);
    const user = userEvent.setup();
    await renderHeader({ ruta: '/catalogo' });

    await user.click(screen.getByText('¿Qué estás buscando?'));
    const input = screen.getByPlaceholderText('¿Qué estás buscando?');
    await user.type(input, 'SILLA');

    expect(screen.getByText('Silla de roble')).toBeInTheDocument();
    expect(screen.queryByText('Mesa de centro')).not.toBeInTheDocument();

    await user.click(screen.getByText('Silla de roble'));

    expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/mueble/silla-de-roble-m1');
  });

  it('sin coincidencias, muestra un mensaje de "no encontrado" con el término buscado', async () => {
    getMuebles.mockResolvedValue([{ id: 'm1', nombre: 'Silla de roble', categoria: 'Sillas' }]);
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByText('¿Qué estás buscando?'));
    await user.type(screen.getByPlaceholderText('¿Qué estás buscando?'), 'armario');

    expect(screen.getByText(/No se encontraron resultados/)).toBeInTheDocument();
    expect(screen.getByText('armario')).toBeInTheDocument();
  });

  it('sin coincidencias, "Limpiar búsqueda" vacía el campo y deja el foco en él (H40)', async () => {
    getMuebles.mockResolvedValue([{ id: 'm1', nombre: 'Silla de roble', categoria: 'Sillas' }]);
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByText('¿Qué estás buscando?'));
    const campo = screen.getByPlaceholderText('¿Qué estás buscando?');
    await user.type(campo, 'armario');
    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));

    expect(campo).toHaveValue('');
    expect(campo).toHaveFocus();
    expect(screen.queryByText(/No se encontraron resultados/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpiar búsqueda' })).not.toBeInTheDocument();
  });});

// H39: en el móvil la barra de búsqueda está oculta (CSS, ver e2e/busqueda.spec.js); ahí se busca
// con la lupa. Las dos son botones de verdad, así que se llega a ellas con el teclado.
describe('Header — buscador accesible (H39)', () => {
  const panel = () => document.querySelector('.search-overlay');

  it('la lupa es un botón con nombre "Buscar"; al pulsarla se abre el buscador con el foco en el campo', async () => {
    const user = userEvent.setup();
    await renderHeader();

    const lupa = screen.getByRole('button', { name: 'Buscar' });
    expect(panel()).not.toHaveClass('open');
    expect(panel()).toHaveAttribute('aria-hidden', 'true');

    await user.click(lupa);

    expect(panel()).toHaveClass('open');
    expect(screen.getByRole('dialog', { name: 'Buscar en el catálogo' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Buscar en el catálogo' })).toHaveFocus();
  });

  it('"✕ Cerrar" lo oculta, vacía la búsqueda y devuelve el foco a la lupa', async () => {
    const user = userEvent.setup();
    await renderHeader();
    const lupa = screen.getByRole('button', { name: 'Buscar' });

    await user.click(lupa);
    await user.type(screen.getByRole('textbox', { name: 'Buscar en el catálogo' }), 'mesa');
    await user.click(screen.getByRole('button', { name: '✕ Cerrar' }));

    expect(panel()).not.toHaveClass('open');
    expect(screen.getByPlaceholderText('¿Qué estás buscando?')).toHaveValue('');
    expect(lupa).toHaveFocus();
  });

  it('con el teclado: Tab hasta la barra, Enter la abre y Escape la cierra devolviendo el foco', async () => {
    const user = userEvent.setup();
    await renderHeader();
    const barra = screen.getByRole('button', { name: '¿Qué estás buscando?' });

    barra.focus();
    await user.keyboard('{Enter}');
    const campo = screen.getByRole('textbox', { name: 'Buscar en el catálogo' });
    expect(campo).toHaveFocus();
    expect(campo).toHaveAttribute('tabindex', '0');

    await user.keyboard('{Escape}');

    expect(panel()).not.toHaveClass('open');
    expect(barra).toHaveFocus();
    expect(screen.getByPlaceholderText('¿Qué estás buscando?')).toHaveAttribute('tabindex', '-1');
  });

  it('cerrado, ni el campo ni "✕ Cerrar" están en el orden de tabulación', async () => {
    await renderHeader();
    expect(screen.getByPlaceholderText('¿Qué estás buscando?')).toHaveAttribute('tabindex', '-1');
    expect(document.querySelector('.close-search-btn')).toHaveAttribute('tabindex', '-1');
  });
});

// Accesibilidad (auditoría del 5 oct 2026): los botones de icono tienen nombre y las sugerencias del
// buscador son botones (antes, <li> con onClick: no se llegaba a ellas con el teclado).
describe('Header — accesibilidad', () => {
  it('el botón del menú lateral se llama "Abrir el menú" y dice si está abierto; las ✕ se llaman "Cerrar el menú"', async () => {
    const user = userEvent.setup();
    await renderHeader();

    const menu = screen.getByRole('button', { name: 'Abrir el menú' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    await user.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('button', { name: 'Cerrar el menú' })).toHaveLength(2);
  });

  it('las sugerencias del buscador son botones que llevan a su categoría', async () => {
    getCategorias.mockResolvedValue([{ id: 1, nombre: 'Mobiliario', categoria_padre_id: null }]);
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(within(document.querySelector('.search-suggestions')).getByRole('button', { name: 'Mobiliario' }));

    expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/catalogo');
    expect(document.querySelector('.search-overlay')).not.toHaveClass('open');
  });

  it('desde el catálogo ordenado, ir a una categoría por el menú conserva el orden (?orden=)', async () => {
    getCategorias.mockResolvedValue([{ id: 1, nombre: 'Mobiliario', categoria_padre_id: null }]);
    const user = userEvent.setup();
    await renderHeader({ ruta: '/catalogo?orden=referencia_desc' });

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(within(document.querySelector('.search-suggestions')).getByRole('button', { name: 'Mobiliario' }));

    expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/catalogo');
    expect(screen.getByTestId('ruta-actual')).toHaveAttribute('data-busqueda', '?categoria=Mobiliario&orden=referencia_desc');
  });

  it('fuera del catálogo (sin ?orden=), el menú lleva a la categoría sin añadir nada', async () => {
    getCategorias.mockResolvedValue([{ id: 1, nombre: 'Mobiliario', categoria_padre_id: null }]);
    const user = userEvent.setup();
    await renderHeader({ ruta: '/contacto' });

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(within(document.querySelector('.search-suggestions')).getByRole('button', { name: 'Mobiliario' }));

    expect(screen.getByTestId('ruta-actual')).toHaveAttribute('data-busqueda', '?categoria=Mobiliario');
  });

  it('el buscador encuentra por referencia y descripción (sin tildes), y Enter navega a /catalogo?q=', async () => {
    getMuebles.mockResolvedValue([
      {
        id: 'm1',
        nombre: 'Sillón curvo',
        categoria: 'Butacas',
        referencia: 'NAV-BUT-007',
        descripcion: 'Tapizado en lino beige y madera de haya'
      },
      { id: 'm2', nombre: 'Mesa auxiliar', categoria: 'Mesas', referencia: 'NAV-MES-001', descripcion: 'Acero' }
    ]);
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByText('¿Qué estás buscando?'));
    const campo = screen.getByRole('textbox', { name: 'Buscar en el catálogo' });
    await user.type(campo, 'nav-but-007');
    expect(screen.getByText('Sillón curvo')).toBeInTheDocument();
    expect(screen.getByText(/Ref\. NAV-BUT-007/)).toBeInTheDocument();

    await user.clear(campo);
    await user.type(campo, 'lino{Enter}');
    expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/catalogo');
    expect(screen.getByTestId('ruta-actual')).toHaveAttribute('data-busqueda', '?q=lino');
  });

  it('añade la clase is-scrolled al header al hacer scroll y muestra el enlace "Ver los N resultados" si hay más de 6', async () => {
    getMuebles.mockResolvedValue(
      Array.from({ length: 7 }, (_, i) => ({
        id: `s-${i}`,
        nombre: `Silla vintage ${i + 1}`,
        categoria: 'Sillas',
        referencia: `NAV-SIL-${i + 1}`,
        descripcion: 'Madera curvada'
      }))
    );

    const scrollOriginal = window.scrollY;
    try {
      Object.defineProperty(window, 'scrollY', { value: 40, writable: true, configurable: true });
      const user = userEvent.setup();
      await renderHeader();

      act(() => {
        window.dispatchEvent(new Event('scroll'));
      });
      expect(document.querySelector('header.kave-header')).toHaveClass('is-scrolled');

      await user.click(screen.getByText('¿Qué estás buscando?'));
      await user.type(screen.getByRole('textbox', { name: 'Buscar en el catálogo' }), 'Silla');
      await user.click(await screen.findByRole('button', { name: /Ver los 7 resultados en catálogo/ }));

      expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/catalogo');
      expect(screen.getByTestId('ruta-actual')).toHaveAttribute('data-busqueda', '?q=Silla');
    } finally {
      Object.defineProperty(window, 'scrollY', { value: scrollOriginal, writable: true, configurable: true });
    }
  });

  it('el menú lateral muestra la navegación editorial completa, dirección del almacén y se cierra con Escape', async () => {
    const user = userEvent.setup();
    await renderHeader();

    await user.click(screen.getByRole('button', { name: 'Abrir el menú' }));
    const panelMenu = document.querySelector('.primary-panel');
    expect(panelMenu).toHaveClass('open');

    for (const etiqueta of ['Productos', 'Catálogo completo', 'Alquiler para rodajes', 'Sobre nosotros', 'Sostenibilidad', 'Contacto y cita']) {
      expect(within(panelMenu).getByRole('button', { name: new RegExp(etiqueta) })).toBeInTheDocument();
    }
    expect(within(panelMenu).getByText(new RegExp(BRAND.contacto.direccion))).toBeInTheDocument();
    expect(within(panelMenu).getByRole('link', { name: /Cómo llegar/ })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(panelMenu).not.toHaveClass('open');

    await user.click(screen.getByRole('button', { name: 'Abrir el menú' }));
    await user.click(within(panelMenu).getByRole('button', { name: 'Alquiler para rodajes' }));
    expect(screen.getByTestId('ruta-actual')).toHaveTextContent('/alquiler-rodajes');
    expect(panelMenu).not.toHaveClass('open');
  });
});
