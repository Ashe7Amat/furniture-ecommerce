import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ProductCard from './ProductCard';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';
import { CompareContext } from '../context/CompareContext';
import { LanguageProvider } from '../context/LanguageContext';
import { CLAVE_IDIOMA } from '../i18n/traducciones';
import { PLACEHOLDER_IMG } from '../utils/images';

// Contextos "de mentira" para no depender de los providers reales (que a su vez dependen
// de AuthContext + localStorage): solo hace falta la forma que ProductCard/QuickViewModal
// usan. CartContext solo lo necesita el QuickViewModal que se abre con "Vista rápida".
const renderProductCard = (
  mueble,
  favContext = { toggleFavorite: vi.fn(), isFavorite: () => false },
  cartContext = { addToCart: vi.fn() },
  props = {}
) => {
  return render(
    <MemoryRouter>
      <CartContext.Provider value={cartContext}>
        <FavoritesContext.Provider value={favContext}>
          <ProductCard mueble={mueble} {...props} />
        </FavoritesContext.Provider>
      </CartContext.Provider>
    </MemoryRouter>
  );
};

describe('ProductCard', () => {
  it('muestra el nombre, la descripción y el precio del mueble', () => {
    renderProductCard({
      id: '1',
      nombre: 'Baúl de viaje',
      descripcion: 'Restaurado a mano',
      precio_venta: 110,
      estado: 'disponible',
    });

    expect(screen.getByText('Baúl de viaje')).toBeInTheDocument();
    expect(screen.getByText('Restaurado a mano')).toBeInTheDocument();
    expect(screen.getByText('110 €')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/mueble/baul-de-viaje-1');
  });

  it('enlaza a la ficha con slug y UUID cuando el id es un UUID', () => {
    renderProductCard({
      id: '3f2a9c1e-7b41-4d2a-9e0f-1a2b3c4d5e6f',
      nombre: 'Silla Thonet',
      estado: 'disponible',
    });

    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/mueble/silla-thonet-3f2a9c1e-7b41-4d2a-9e0f-1a2b3c4d5e6f'
    );
  });

  it('usa la imagen del placeholder propio si el mueble no tiene fotos', () => {
    renderProductCard({ id: '2', nombre: 'Silla', imagenes: [], estado: 'disponible' });

    const img = screen.getByAltText('Silla');
    expect(img).toHaveAttribute('src', PLACEHOLDER_IMG);
  });

  it('usa la primera foto real cuando el mueble sí tiene imágenes', () => {
    renderProductCard({
      id: '3',
      nombre: 'Mesa',
      imagenes: ['mesa-1.jpg', 'mesa-2.jpg'],
      estado: 'disponible',
    });

    expect(screen.getByAltText('Mesa')).toHaveAttribute('src', 'mesa-1.jpg');
  });

  it('si la foto tiene miniatura (-full.webp), la tarjeta pinta la miniatura y la vista rápida, la grande (H61)', async () => {
    const user = userEvent.setup();
    const foto = 'https://x.supabase.co/storage/v1/object/public/imagenes/muebles/abc-1791300000000';
    renderProductCard({
      id: '4',
      nombre: 'Butaca',
      imagenes: [`${foto}-full.webp`, 'butaca-2.jpg'],
      estado: 'disponible',
    });

    expect(screen.getByAltText('Butaca')).toHaveAttribute('src', `${foto}-thumb.webp`);

    await user.click(screen.getByRole('button', { name: /vista rápida/i }));
    const vistaRapida = within(screen.getByRole('dialog'));
    expect(vistaRapida.getByAltText('Butaca')).toHaveAttribute('src', `${foto}-full.webp`);
  });

  // El srcset repetía la misma foto como 320w, 640w y 960w: el navegador tomaba la miniatura de 400 px por
  // una de 960 y la daba por más pequeña (163 px en un Pixel 5, e2e/imagenes.spec.js).
  it('la foto no lleva un srcset que repite la misma URL con otros anchos', () => {
    renderProductCard({ id: '5', nombre: 'Cómoda', imagenes: ['comoda-full.webp'], estado: 'disponible' });

    const img = screen.getByAltText('Cómoda');
    expect(img).not.toHaveAttribute('srcset');
    expect(img).not.toHaveAttribute('sizes');
  });

  it('el nombre es un h2 (catálogo) y, con nivelTitulo="h3", un h3 (portada, bajo «Piezas destacadas»)', () => {
    const mueble = { id: '6', nombre: 'Aparador', estado: 'disponible' };
    const { unmount } = renderProductCard(mueble);
    expect(screen.getByRole('heading', { level: 2, name: 'Aparador' })).toHaveClass('product-title');
    unmount();

    renderProductCard(mueble, undefined, undefined, { nivelTitulo: 'h3' });
    expect(screen.getByRole('heading', { level: 3, name: 'Aparador' })).toHaveClass('product-title');
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('muestra la insignia de "Vendido" y el precio tachado cuando el estado es vendido', () => {
    renderProductCard({
      id: '4',
      nombre: 'Armario',
      precio_venta: 250,
      estado: 'vendido',
    });

    expect(screen.getByText('Vendido')).toBeInTheDocument();
    // Con estado "vendido" no debe verse el botón de vista rápida
    expect(screen.queryByText('Vista rápida')).not.toBeInTheDocument();
  });

  it('muestra la insignia de "Alquilado", sin tachar el precio, y también oculta la vista rápida', () => {
    renderProductCard({
      id: '5',
      nombre: 'Lámpara',
      precio_alquiler_dia: 8,
      estado: 'alquilado',
    });

    expect(screen.getByText('Alquilado')).toBeInTheDocument();
    // A diferencia de "vendido", el precio de "alquilado" no aparece tachado
    expect(screen.getByText('8 €/día')).toBeInTheDocument();
    expect(screen.queryByText('Vista rápida')).not.toBeInTheDocument();
  });

  // CAMBIADO A PROPÓSITO (fase C, 2 oct 2026): el texto unificado es "Consultar precio" (antes, "Consultar").
  it('sin ningún precio, invita a "Consultar precio"', () => {
    renderProductCard({ id: '6', nombre: 'Pieza sin tasar', estado: 'disponible' });
    expect(screen.getByText('Consultar precio')).toBeInTheDocument();
  });

  it('vendida y sin ningún precio: no enseña precio (ni "Consultar precio" ni "null €/día")', () => {
    renderProductCard({ id: '7', nombre: 'Pieza vendida sin tasar', estado: 'vendido' });
    expect(document.querySelector('.price-value')).toBeEmptyDOMElement();
  });

  it('el botón de favorito llama a toggleFavorite sin navegar a la ficha', async () => {
    const user = userEvent.setup();
    const toggleFavorite = vi.fn();
    renderProductCard(
      { id: '7', nombre: 'Cómoda', estado: 'disponible' },
      { toggleFavorite, isFavorite: () => false }
    );

    await user.click(screen.getByRole('button', { name: 'Favorito' }));

    expect(toggleFavorite).toHaveBeenCalledWith('7');
  });

  it('siendo ya favorito, el icono de favorito se rellena', () => {
    renderProductCard(
      { id: '8', nombre: 'Espejo', estado: 'disponible' },
      { toggleFavorite: vi.fn(), isFavorite: () => true }
    );

    const icono = screen.getByRole('button', { name: 'Favorito' }).querySelector('svg');
    expect(icono).toHaveAttribute('fill', 'var(--accent-color)');
  });

  it('"Vista rápida" abre el QuickViewModal del mismo mueble', async () => {
    const user = userEvent.setup();
    renderProductCard({
      id: '9',
      nombre: 'Butaca',
      descripcion: 'Tapizada en terciopelo',
      precio_venta: 300,
      estado: 'disponible',
    });

    await user.click(screen.getByText('Vista rápida'));

    const dialogo = screen.getByRole('dialog');
    expect(dialogo).toBeInTheDocument();
    expect(within(dialogo).getByRole('heading', { name: 'Butaca' })).toBeInTheDocument();
  });

  describe('Rediseño premium (Fase 1) y tarjetas limpias 4:5 (R2)', () => {
    it('en una pieza disponible no muestra el badge "Disponible", usa ratio 4:5 (320x400) y enseña el CTA "Solicitar información →"', () => {
      renderProductCard({
        id: '10',
        nombre: 'Mesa de centro',
        referencia: 'NAV-MES-010',
        estado: 'disponible',
      });

      expect(screen.queryByText('Disponible')).not.toBeInTheDocument();
      expect(document.querySelector('.product-badge--available')).toBeNull();
      expect(document.querySelector('.product-badge-overlay')).toBeNull();
      const img = screen.getByAltText('Mesa de centro');
      expect(img).toHaveAttribute('width', '320');
      expect(img).toHaveAttribute('height', '400');
      expect(screen.getByText('Solicitar información →')).toBeInTheDocument();
      expect(screen.getByText('Ref. NAV-MES-010')).toBeInTheDocument();
    });

    it('en una pieza vendida, muestra el badge "Vendido", la imagen en escala de grises y el CTA "Ver detalles →"', () => {
      renderProductCard({
        id: '11',
        nombre: 'Aparador Mid-Century',
        estado: 'vendido',
        imagenes: ['aparador.jpg']
      });

      expect(screen.getByText('Vendido')).toHaveClass('product-badge', 'product-badge--sold');
      expect(screen.getByAltText('Aparador Mid-Century')).toHaveClass('product-image--sold');
      expect(screen.getByText('Ver detalles →')).toBeInTheDocument();
    });

    it('en una pieza alquilada, muestra el badge "Alquilado" y el contenedor product-footer no desborda', () => {
      renderProductCard({
        id: '12',
        nombre: 'Silla Windsor restaurada',
        estado: 'alquilado',
        precio_venta: 180
      });

      const badge = screen.getByText('Alquilado');
      expect(badge).toHaveClass('product-badge', 'product-badge--rented');

      const footer = document.querySelector('.product-footer');
      expect(footer).toBeInTheDocument();
      expect(footer).toContainElement(screen.getByText('180 €'));
      expect(footer).toContainElement(screen.getByText('Solicitar información →'));
    });

    it('con más de una foto, muestra la segunda foto de hover y el contador de fotos', () => {
      renderProductCard({
        id: '13',
        nombre: 'Sofá Chester',
        estado: 'disponible',
        imagenes: ['sofa-1.jpg', 'sofa-2.jpg', 'sofa-3.jpg']
      });

      const hoverImg = document.querySelector('.product-image--hover');
      expect(hoverImg).toBeInTheDocument();
      expect(hoverImg).toHaveAttribute('src', 'sofa-2.jpg');
      expect(screen.getByText('3 fotos')).toBeInTheDocument();
    });
  });

  describe('Comparador en tarjeta', () => {
    it('es tolerante cuando CompareContext está ausente o vacío', () => {
      renderProductCard({ id: '14', nombre: 'Mesita', estado: 'disponible' });
      expect(screen.queryByRole('button', { name: /Comparar/i })).not.toBeInTheDocument();
    });

    it('muestra el botón de comparar cuando CompareContext está disponible y alterna el estado activo', async () => {
      const user = userEvent.setup();
      const toggleCompare = vi.fn();
      const mueble = { id: '15', nombre: 'Consola latón', estado: 'disponible' };

      const { rerender } = render(
        <MemoryRouter>
          <CartContext.Provider value={{ addToCart: vi.fn() }}>
            <FavoritesContext.Provider value={{ toggleFavorite: vi.fn(), isFavorite: () => false }}>
              <CompareContext.Provider value={{ toggleCompare, isInCompare: () => false }}>
                <ProductCard mueble={mueble} />
              </CompareContext.Provider>
            </FavoritesContext.Provider>
          </CartContext.Provider>
        </MemoryRouter>
      );

      const boton = screen.getByRole('button', { name: 'Comparar Consola latón' });
      expect(boton).toHaveAttribute('aria-pressed', 'false');
      await user.click(boton);
      expect(toggleCompare).toHaveBeenCalledWith(mueble);

      rerender(
        <MemoryRouter>
          <CartContext.Provider value={{ addToCart: vi.fn() }}>
            <FavoritesContext.Provider value={{ toggleFavorite: vi.fn(), isFavorite: () => false }}>
              <CompareContext.Provider value={{ toggleCompare, isInCompare: () => true }}>
                <ProductCard mueble={mueble} />
              </CompareContext.Provider>
            </FavoritesContext.Provider>
          </CartContext.Provider>
        </MemoryRouter>
      );

      const botonActivo = screen.getByRole('button', { name: 'Quitar Consola latón del comparador' });
      expect(botonActivo).toHaveAttribute('aria-pressed', 'true');
      expect(botonActivo).toHaveClass('is-active');
    });

    it('incluye tooltip discreto de comparar y cambia su texto según estado e idioma', () => {
      localStorage.setItem(CLAVE_IDIOMA, 'fr');
      const mueble = {
        id: '16',
        nombre: 'Butaca de piel',
        descripcion: 'Piel natural',
        estado: 'disponible',
        imagenes: ['a.jpg', 'b.jpg'],
        traducciones: {
          fr: { nombre: 'Fauteuil en cuir', descripcion: 'Cuir naturel' },
        },
      };

      const { rerender } = render(
        <LanguageProvider>
          <MemoryRouter>
            <CartContext.Provider value={{ addToCart: vi.fn() }}>
              <FavoritesContext.Provider value={{ toggleFavorite: vi.fn(), isFavorite: () => false }}>
                <CompareContext.Provider value={{ toggleCompare: vi.fn(), isInCompare: () => false }}>
                  <ProductCard mueble={mueble} />
                </CompareContext.Provider>
              </FavoritesContext.Provider>
            </CartContext.Provider>
          </MemoryRouter>
        </LanguageProvider>
      );

      expect(screen.getByText('Fauteuil en cuir')).toBeInTheDocument();
      expect(screen.getByText('Cuir naturel')).toBeInTheDocument();
      expect(screen.getByText('Prix sur demande')).toBeInTheDocument();
      expect(screen.getByText('Aperçu rapide')).toBeInTheDocument();
      expect(screen.getByText('Demander des infos →')).toBeInTheDocument();
      expect(document.querySelector('.compare-tooltip')).toHaveTextContent('Comparer');

      rerender(
        <LanguageProvider>
          <MemoryRouter>
            <CartContext.Provider value={{ addToCart: vi.fn() }}>
              <FavoritesContext.Provider value={{ toggleFavorite: vi.fn(), isFavorite: () => false }}>
                <CompareContext.Provider value={{ toggleCompare: vi.fn(), isInCompare: () => true }}>
                  <ProductCard mueble={mueble} />
                </CompareContext.Provider>
              </FavoritesContext.Provider>
            </CartContext.Provider>
          </MemoryRouter>
        </LanguageProvider>
      );

      expect(document.querySelector('.compare-tooltip')).toHaveTextContent('Dans le comparateur');
    });
  });

  describe('Fade-in de imagen y badge Nuevo (<= 14 días)', () => {
    it('añade is-loaded al cargar o fallar la imagen principal', () => {
      renderProductCard({ id: '17', nombre: 'Mesa fade', imagenes: ['a.jpg'], estado: 'disponible' });
      const img = screen.getByAltText('Mesa fade');
      expect(img).not.toHaveClass('is-loaded');

      fireEvent.load(img);
      expect(img).toHaveClass('is-loaded');

      renderProductCard({ id: '18', nombre: 'Mesa error', imagenes: ['b.jpg'], estado: 'disponible' });
      const imgErr = screen.getByAltText('Mesa error');
      fireEvent.error(imgErr);
      expect(imgErr).toHaveClass('is-loaded');
    });

    it('muestra badge Nuevo en piezas disponibles de los últimos 14 días y lo omite si supera 14 días o está vendida/alquilada', () => {
      const hace3Dias = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
      const hace20Dias = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString();

      const { unmount } = renderProductCard({ id: '19', nombre: 'Nueva', estado: 'disponible', created_at: hace3Dias });
      expect(screen.getByText('Nuevo')).toHaveClass('product-badge', 'product-badge--new');
      unmount();

      const { unmount: unmount2 } = renderProductCard({ id: '20', nombre: 'Antigua', estado: 'disponible', created_at: hace20Dias });
      expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
      unmount2();

      renderProductCard({ id: '21', nombre: 'Vendida nueva', estado: 'vendido', created_at: hace3Dias });
      expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
      expect(screen.getByText('Vendido')).toBeInTheDocument();
    });
  });
});



