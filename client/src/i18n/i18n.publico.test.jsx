// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LanguageProvider } from '../context/LanguageContext';
import { CartContext } from '../context/CartContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { CompareContext } from '../context/CompareContext';
import { CLAVE_IDIOMA } from './traducciones';
import QuickViewModal from '../components/QuickViewModal';
import ModalContacto from '../components/ModalContacto';
import PresupuestoRodajeModal from '../components/PresupuestoRodajeModal';
import BarraComparador from '../components/BarraComparador';
import FiltrosActivosChips from '../components/FiltrosActivosChips';
import ProductsTable from '../components/ProductsTable';
import Legal from '../pages/Legal';
import PrivacyPolicy from '../pages/PrivacyPolicy';
import Terms from '../pages/Terms';
import About from '../pages/About';
import Sustainability from '../pages/Sustainability';
import NotFound from '../pages/NotFound';
import CheckoutCancelado from '../pages/CheckoutCancelado';

vi.mock('../services/api', () => ({
  enviarContacto: vi.fn().mockResolvedValue({ success: true }),
}));

const MUEBLE = {
  id: 'm-1',
  nombre: 'Sillón curvo',
  categoria: 'Butacas',
  descripcion: 'Tapizado en lino natural.',
  material: 'Haya',
  epoca: 'Años 60',
  medidas: '70 x 70 x 80 cm',
  precio_venta: 420,
  precio_alquiler_dia: 25,
  estado: 'disponible',
  stock: 2,
  referencia: 'NAV-BUT-001',
  imagenes: ['https://img.test/1.jpg'],
  traducciones: {
    ca: { nombre: 'Butaca corba', material: 'Faig', epoca: 'Anys 60' },
    en: { nombre: 'Curved Armchair', material: 'Beech', epoca: '1960s' },
    fr: {
      nombre: 'Fauteuil courbé',
      descripcion: 'Tapissé en lin naturel.',
      material: 'Hêtre',
      epoca: 'Années 60',
    },
  },
};

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(CLAVE_IDIOMA, 'fr');
});

const envolver = (ui) =>
  render(
    <LanguageProvider>
      <MemoryRouter>
        <CartContext.Provider value={{ addToCart: vi.fn(), cestaLlena: false }}>
          <FavoritesContext.Provider value={{ toggleFavorite: vi.fn(), isFavorite: () => false }}>
            <CompareContext.Provider
              value={{
                items: [MUEBLE],
                maxItems: 3,
                isOpen: true,
                openCompare: vi.fn(),
                closeCompare: vi.fn(),
                removeFromCompare: vi.fn(),
                clearCompare: vi.fn(),
              }}
            >
              {ui}
            </CompareContext.Provider>
          </FavoritesContext.Provider>
        </CartContext.Provider>
      </MemoryRouter>
    </LanguageProvider>
  );

describe('Cobertura i18n pública en francés (FR) y maquetación responsive', () => {
  it('traduce QuickViewModal, ModalContacto, PresupuestoRodajeModal, BarraComparador, ComparadorModal, FiltrosActivosChips y ProductsTable al francés', () => {
    const { unmount } = envolver(<QuickViewModal mueble={MUEBLE} onClose={vi.fn()} />);
    expect(screen.getByText('Fauteuil courbé')).toBeInTheDocument();
    expect(screen.getByText('Fauteuils')).toBeInTheDocument();
    expect(screen.getByText('Tapissé en lin naturel.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter au panier' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la fiche complète →' })).toBeInTheDocument();
    unmount();

    const { unmount: u2 } = envolver(<ModalContacto mueble={MUEBLE} onClose={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Demander des informations' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Envoyer la demande' })).toBeInTheDocument();
    u2();

    const { unmount: u3 } = envolver(<PresupuestoRodajeModal piezas={[MUEBLE]} onClose={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Devis tournage' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Demander un devis' })).toBeInTheDocument();
    u3();

    const { unmount: u4 } = envolver(<BarraComparador />);
    expect(screen.getByText('Comparer (1/3)')).toBeInTheDocument();
    const modal = screen.getByRole('dialog');
    expect(within(modal).getByText('Comparer les pièces (1)')).toBeInTheDocument();
    expect(within(modal).getByText('Hêtre')).toBeInTheDocument();
    expect(within(modal).getByText('Années 60')).toBeInTheDocument();
    expect(within(modal).getByText('Voir la fiche →')).toBeInTheDocument();
    u4();

    const { unmount: u5 } = envolver(
      <FiltrosActivosChips
        categoria="Sillas"
        busqueda="lino"
        modalidad="alquiler"
        soloDisponibles={true}
        orden="menor"
        onQuitar={vi.fn()}
        onLimpiarTodo={vi.fn()}
      />
    );
    expect(screen.getByText('Chaises')).toBeInTheDocument();
    expect(screen.getByText('À louer')).toBeInTheDocument();
    expect(screen.getByText('Disponibles uniquement')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tout effacer' })).toBeInTheDocument();
    u5();

    envolver(<ProductsTable productos={[MUEBLE]} />);
    expect(screen.getByRole('table', { name: 'Catalogue de meubles, vue liste' })).toBeInTheDocument();
    expect(screen.getByText('Fauteuil courbé')).toBeInTheDocument();
    expect(screen.getByText('Fauteuils')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voir Fauteuil courbé' })).toBeInTheDocument();
  });

  it('traduce páginas legales, editoriales, 404 y pago cancelado al francés', () => {
    for (const [Comp, h1] of [
      [Legal, 'Mentions Légales'],
      [PrivacyPolicy, 'Politique de Confidentialité'],
      [Terms, 'Conditions Générales'],
      [Sustainability, 'Durabilité et Restauration'],
      [NotFound, 'Cette pièce n’est pas dans l’entrepôt'],
      [CheckoutCancelado, 'Paiement annulé'],
    ]) {
      const { unmount } = envolver(<Comp />);
      expect(screen.getByRole('heading', { level: 1, name: h1 })).toBeInTheDocument();
      unmount();
    }

    envolver(<About />);
    expect(screen.getByText('À propos de nous')).toBeInTheDocument();
  });

  it('HeaderFooter.css evita el recorte del icono de cesta en anchuras medias (min-width: 0 y flex-shrink: 0)', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/HeaderFooter.css'), 'utf8');
    expect(css).toMatch(/\.header-center\s*\{[^}]*min-width:\s*0;/);
    expect(css).toMatch(/\.header-right\s*\{[^}]*flex-shrink:\s*0;/);
    expect(css).toMatch(/@media\s*\(max-width:\s*1200px\)/);
  });
});
