// Catálogo: el selector "Ordenar por". Sale siempre, con "Recomendados" (el orden de la API) y la
// referencia (A-Z y Z-A). Las dos opciones de precio solo salen si hay precios (fase C): con los
// precios ocultos (MOSTRAR_PRECIOS), todas las piezas llegan sin precio y ordenar por precio no
// haría nada. El orden elegido va en la URL (?orden=), como la categoría.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import Catalog from './Catalog';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';
import { ToastContext } from '../context/ToastContext';
import { getMuebles, getCategorias } from '../services/api';
import { registrarVistoRecientemente } from '../utils/vistosRecientemente';

vi.mock('../services/api');

const pieza = (id, nombre, precio_venta = null, precio_alquiler_dia = null) => ({
  id, nombre, categoria: 'Sillas', descripcion: '', imagenes: [], estado: 'disponible', referencia: null,
  precio_venta, precio_alquiler_dia
});
const conReferencia = (id, nombre, referencia, extra = {}) => ({ ...pieza(id, nombre), referencia, ...extra });
const SIN_PRECIOS = [pieza('a', 'Aparador'), pieza('b', 'Banco'), pieza('c', 'Cómoda')];

// Sin precios (como en producción hoy), en el orden en que llegan de la API. Dos sin referencia: una
// null (Banco) y otra vacía (Escritorio). Aparador lleva NAV-SIL-010, que comparando texto letra a
// letra iría antes que la NAV-SIL-002 de Diván.
const CON_REFERENCIAS = [
  conReferencia('a', 'Aparador', 'NAV-SIL-010'),
  pieza('b', 'Banco'),
  conReferencia('c', 'Cómoda', 'NAV-MES-001'),
  conReferencia('d', 'Diván', 'NAV-SIL-002'),
  conReferencia('e', 'Escritorio', '')
];
const ORDEN_API = ['Aparador', 'Banco', 'Cómoda', 'Diván', 'Escritorio'];
const REFERENCIA_A_Z = ['Cómoda', 'Diván', 'Aparador', 'Banco', 'Escritorio'];
const REFERENCIA_Z_A = ['Aparador', 'Diván', 'Cómoda', 'Banco', 'Escritorio'];

const CATEGORIAS = [
  { id: 1, nombre: 'Mobiliario', categoria_padre_id: null },
  { id: 2, nombre: 'Sillas', categoria_padre_id: 1 },
  { id: 3, nombre: 'Mesas', categoria_padre_id: 1 }
];

// Pinta la parte ?... de la URL del MemoryRouter, para comprobar lo que el catálogo escribe en ella.
const BusquedaActual = () => <div data-testid="busqueda-url">{useLocation().search}</div>;
const busquedaUrl = () => screen.getByTestId('busqueda-url').textContent;
const parametroUrl = (nombre) => new URLSearchParams(busquedaUrl()).get(nombre);

// `ruta` es la URL con la que se entra (p. ej. '/catalogo?orden=referencia_desc', como al recargar
// o al abrir un enlace compartido). `enTabla` monta la vista de tabla en vez de la de tarjetas.
const montar = async (muebles, { ruta = '/catalogo', categorias = [], favoritos = [], enTabla = false } = {}) => {
  getMuebles.mockResolvedValue(muebles);
  getCategorias.mockResolvedValue(categorias);
  if (enTabla) localStorage.setItem('kaveCatalogView', 'table');
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <CartContext.Provider value={{ addToCart: vi.fn() }}>
        <FavoritesContext.Provider value={{ favorites: favoritos, toggleFavorite: vi.fn(), isFavorite: () => false }}>
          <Catalog />
          <BusquedaActual />
        </FavoritesContext.Provider>
      </CartContext.Provider>
    </MemoryRouter>
  );
  if (enTabla) {
    await screen.findByRole('table', { name: 'Catálogo de muebles, vista de lista' });
    return;
  }
  // CAMBIADO A PROPÓSITO (5 oct 2026, H43): el nombre de cada pieza es un h2 (antes h3, que saltaba
  // un nivel después del h1 del catálogo).
  await screen.findByRole('heading', { level: 2, name: muebles[0].nombre });
};
// CAMBIADO A PROPÓSITO (9 oct 2026, orden por referencia): la etiqueta es "Ordenar por" (antes
// "Ordenar por precio"), porque ya no solo ordena por precio.
const selectorOrden = () => screen.queryByLabelText('Ordenar por');
const valoresOrden = () => [...selectorOrden().options].map((o) => o.value);
const nombres = () => [...document.querySelectorAll('.product-title')].map((h) => h.textContent);
// En la tabla, el nombre de cada fila es el texto alternativo de su miniatura (la celda del nombre
// lleva también la referencia debajo).
const nombresEnTabla = () =>
  [...document.querySelectorAll('.products-table-row .products-table-col-thumb img')].map((img) => img.alt);

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('Catalog — el selector "Ordenar por"', () => {
  // CAMBIADO A PROPÓSITO (9 oct 2026, orden por referencia): sin precios el selector ya sale (antes
  // no salía), porque por referencia se puede ordenar igual; lo que no sale son las opciones de precio.
  it('sin ningún precio en el catálogo (precios ocultos), el selector sale, pero sin las opciones de precio', async () => {
    await montar(SIN_PRECIOS);

    expect(selectorOrden()).toBeInTheDocument();
    expect(selectorOrden()).toHaveAttribute('id', 'sort-select');
    expect(selectorOrden()).toHaveValue('recomendados');
    expect(valoresOrden()).toEqual(['recomendados', 'recientes', 'referencia_asc', 'referencia_desc']);
    expect(screen.getByRole('option', { name: 'Recomendados' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Más recientes' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Referencia (A-Z)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Referencia (Z-A)' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Precio: Menor a Mayor' })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Precio: Mayor a Menor' })).not.toBeInTheDocument();
  });

  // CAMBIADO A PROPÓSITO (9 oct 2026, orden por referencia): con precios hay cinco opciones (antes
  // tres): las de referencia van entre "Recomendados" y las de precio.
  it('con precios, el selector sale también con las dos opciones de precio, y ordena', async () => {
    const user = userEvent.setup();
    await montar([pieza('a', 'Aparador', 300), pieza('b', 'Banco', 100), pieza('c', 'Cómoda', 200)]);

    expect(selectorOrden()).toBeInTheDocument();
    expect(valoresOrden()).toEqual(['recomendados', 'recientes', 'referencia_asc', 'referencia_desc', 'menor', 'mayor']);

    await user.selectOptions(selectorOrden(), 'menor');
    expect(nombres()).toEqual(['Banco', 'Cómoda', 'Aparador']);
    await user.selectOptions(selectorOrden(), 'mayor');
    expect(nombres()).toEqual(['Aparador', 'Cómoda', 'Banco']);
  });

  // CAMBIADO A PROPÓSITO (9 oct 2026, orden por referencia): el selector sale siempre; lo que se
  // comprueba ahora es que salgan las opciones de precio.
  it('con una mezcla (algunas con precio, otras sin), salen las opciones de precio', async () => {
    await montar([pieza('a', 'Aparador'), pieza('b', 'Banco', null, 15), pieza('c', 'Cómoda')]);
    expect(valoresOrden()).toEqual(['recomendados', 'recientes', 'referencia_asc', 'referencia_desc', 'menor', 'mayor']);
  });

  it('mientras carga, el selector y sus opciones de precio se quedan (no aparecen y desaparecen al llegar los datos)', async () => {
    getMuebles.mockReturnValue(new Promise(() => {}));
    getCategorias.mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={['/catalogo']}>
        <FavoritesContext.Provider value={{ favorites: [], toggleFavorite: vi.fn(), isFavorite: () => false }}>
          <Catalog />
        </FavoritesContext.Provider>
      </MemoryRouter>
    );
    await act(async () => {}); // deja que CategorySlider reciba sus categorías (vacías)
    expect(selectorOrden()).toBeInTheDocument();
    expect(valoresOrden()).toEqual(['recomendados', 'recientes', 'referencia_asc', 'referencia_desc', 'menor', 'mayor']);
  });
});

describe('Catalog — ordenar por referencia', () => {
  it('"Referencia (A-Z)" y "(Z-A)" ordenan en orden natural, con las piezas sin referencia al final en los dos sentidos', async () => {
    const user = userEvent.setup();
    await montar(CON_REFERENCIAS);
    expect(nombres()).toEqual(ORDEN_API);

    await user.selectOptions(selectorOrden(), 'referencia_asc');
    expect(nombres()).toEqual(REFERENCIA_A_Z);

    await user.selectOptions(selectorOrden(), 'referencia_desc');
    expect(nombres()).toEqual(REFERENCIA_Z_A);

    // Volver a "Recomendados" deja otra vez el orden de la API (la lista cargada no se ha tocado).
    await user.selectOptions(selectorOrden(), 'recomendados');
    expect(nombres()).toEqual(ORDEN_API);
  });

  it('con precios también se puede ordenar por referencia', async () => {
    const user = userEvent.setup();
    await montar([
      conReferencia('a', 'Aparador', 'NAV-SIL-002', { precio_venta: 100 }),
      conReferencia('b', 'Banco', 'NAV-MES-001', { precio_venta: 300 }),
      conReferencia('c', 'Cómoda', null, { precio_venta: 200 })
    ]);

    await user.selectOptions(selectorOrden(), 'referencia_asc');
    expect(nombres()).toEqual(['Banco', 'Aparador', 'Cómoda']);
  });

  it('en la vista de tabla, el mismo orden', async () => {
    const user = userEvent.setup();
    await montar(CON_REFERENCIAS, { enTabla: true });
    expect(nombresEnTabla()).toEqual(ORDEN_API);

    await user.selectOptions(selectorOrden(), 'referencia_asc');
    expect(nombresEnTabla()).toEqual(REFERENCIA_A_Z);

    await user.selectOptions(selectorOrden(), 'referencia_desc');
    expect(nombresEnTabla()).toEqual(REFERENCIA_Z_A);
  });

  it('se combina con los filtros: ordena solo lo que queda tras filtrar por categoría y por "Disponible"', async () => {
    const user = userEvent.setup();
    await montar(
      [
        conReferencia('a', 'Aparador', 'NAV-SIL-010'),
        conReferencia('b', 'Banco', 'NAV-MES-001', { categoria: 'Mesas' }),
        conReferencia('c', 'Cómoda', 'NAV-SIL-001', { estado: 'vendido' }),
        conReferencia('d', 'Diván', 'NAV-SIL-002')
      ],
      { ruta: '/catalogo?categoria=Sillas&orden=referencia_asc' }
    );
    expect(nombres()).toEqual(['Cómoda', 'Diván', 'Aparador']);

    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    await user.click(screen.getByRole('checkbox', { name: 'Disponible' }));
    expect(nombres()).toEqual(['Diván', 'Aparador']);
  });
});

describe('Catalog — el orden en la URL (?orden=)', () => {
  it('elegir un orden lo escribe en la URL, y volver a "Recomendados" lo quita (no se escribe)', async () => {
    const user = userEvent.setup();
    await montar(CON_REFERENCIAS);
    expect(busquedaUrl()).toBe('');

    await user.selectOptions(selectorOrden(), 'referencia_asc');
    expect(parametroUrl('orden')).toBe('referencia_asc');

    await user.selectOptions(selectorOrden(), 'referencia_desc');
    expect(parametroUrl('orden')).toBe('referencia_desc');

    await user.selectOptions(selectorOrden(), 'recomendados');
    expect(busquedaUrl()).toBe('');
  });

  it('al entrar con ?orden= (recargar la página o abrir un enlace compartido), el catálogo sale ya ordenado', async () => {
    await montar(CON_REFERENCIAS, { ruta: '/catalogo?orden=referencia_desc' });

    expect(selectorOrden()).toHaveValue('referencia_desc');
    expect(nombres()).toEqual(REFERENCIA_Z_A);
  });

  it('un valor desconocido en la URL se trata como "Recomendados"', async () => {
    await montar(CON_REFERENCIAS, { ruta: '/catalogo?orden=patata' });

    expect(selectorOrden()).toHaveValue('recomendados');
    expect(nombres()).toEqual(ORDEN_API);
  });

  it('un orden de precio en la URL sin precios en el catálogo se comporta como "Recomendados"', async () => {
    await montar(CON_REFERENCIAS, { ruta: '/catalogo?orden=menor' });

    expect(selectorOrden()).toHaveValue('recomendados');
    expect(nombres()).toEqual(ORDEN_API);
  });

  it('un orden de precio en la URL con precios se aplica', async () => {
    await montar([pieza('a', 'Aparador', 300), pieza('b', 'Banco', 100), pieza('c', 'Cómoda', 200)], {
      ruta: '/catalogo?orden=mayor'
    });

    expect(selectorOrden()).toHaveValue('mayor');
    expect(nombres()).toEqual(['Aparador', 'Cómoda', 'Banco']);
  });

  it('cambiar el orden no pierde la categoría de la URL, y cambiar la categoría no pierde el orden', async () => {
    const user = userEvent.setup();
    await montar(CON_REFERENCIAS, { ruta: '/catalogo?categoria=Sillas', categorias: CATEGORIAS });

    await user.selectOptions(selectorOrden(), 'referencia_asc');
    expect(parametroUrl('categoria')).toBe('Sillas');
    expect(parametroUrl('orden')).toBe('referencia_asc');

    await user.selectOptions(screen.getByLabelText('Categoría'), 'Mesas');
    expect(parametroUrl('categoria')).toBe('Mesas');
    expect(parametroUrl('orden')).toBe('referencia_asc');
    expect(selectorOrden()).toHaveValue('referencia_asc');
  });

  it('en los favoritos, cambiar el orden no los quita de la URL y los ordena', async () => {
    const user = userEvent.setup();
    await montar(CON_REFERENCIAS, { ruta: '/catalogo?favorites=true', favoritos: ['a', 'b', 'd'] });
    expect(nombres()).toEqual(['Aparador', 'Banco', 'Diván']);

    await user.selectOptions(selectorOrden(), 'referencia_asc');

    expect(parametroUrl('favorites')).toBe('true');
    expect(parametroUrl('orden')).toBe('referencia_asc');
    expect(nombres()).toEqual(['Diván', 'Aparador', 'Banco']);
  });

  it('"Ver toda la colección" lo deja todo limpio, también el orden', async () => {
    const user = userEvent.setup();
    await montar(CON_REFERENCIAS, { ruta: '/catalogo?categoria=Sillas&orden=referencia_desc' });
    expect(nombres()).toEqual(REFERENCIA_Z_A);

    await user.click(screen.getByRole('button', { name: '← Ver toda la colección' }));

    expect(busquedaUrl()).toBe('');
    expect(selectorOrden()).toHaveValue('recomendados');
    expect(nombres()).toEqual(ORDEN_API);
  });
});

describe('Catálogo — selector de densidad de vista', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('aplica por defecto products-grid--normal y cambia a products-grid--large y products-grid--compact al pulsar los botones', async () => {
    const user = userEvent.setup();
    await montar(SIN_PRECIOS);

    const grid = document.querySelector('.products-grid');
    expect(grid).toHaveClass('products-grid--normal');

    // Cambiar a vista de 2 columnas (large)
    await user.click(screen.getByRole('button', { name: 'Vista de 2 columnas' }));
    expect(document.querySelector('.products-grid')).toHaveClass('products-grid--large');
    expect(document.querySelector('.products-grid')).not.toHaveClass('products-grid--normal');

    // Cambiar a vista de 4 columnas (compact)
    await user.click(screen.getByRole('button', { name: 'Vista de 4 columnas' }));
    expect(document.querySelector('.products-grid')).toHaveClass('products-grid--compact');

    // Cambiar a vista de lista (table)
    await user.click(screen.getByRole('button', { name: 'Vista de lista' }));
    expect(document.querySelector('.products-table')).toBeInTheDocument();
    expect(document.querySelector('.products-grid')).toBeNull();

    // Volver a vista de 3 columnas (normal)
    await user.click(screen.getByRole('button', { name: 'Vista de 3 columnas' }));
    expect(document.querySelector('.products-grid')).toHaveClass('products-grid--normal');
  });

  it('respeta la vista guardada en localStorage al montar', async () => {
    localStorage.setItem('kaveCatalogView', 'grid-large');
    await montar(SIN_PRECIOS);

    expect(document.querySelector('.products-grid')).toHaveClass('products-grid--large');
  });
});

describe('Catalog — búsqueda, filtros en URL y paginación', () => {
  it('filtra por ?q= (referencia o descripción) y sincroniza modalidad y precioMax en la URL', async () => {
    const user = userEvent.setup();
    await montar([
      conReferencia('a', 'Aparador roble', 'NAV-MES-010', { precio_venta: 600, descripcion: 'Madera maciza' }),
      conReferencia('b', 'Silla metal', 'NAV-SIL-002', { precio_venta: 150, precio_alquiler_dia: 12, descripcion: 'Industrial' }),
      conReferencia('c', 'Foco cine', 'NAV-ILU-003', { precio_alquiler_dia: 25, descripcion: 'Rodaje' })
    ]);

    await user.type(screen.getByLabelText('Filtrar por nombre o referencia'), 'NAV-SIL');
    expect(nombres()).toEqual(['Silla metal']);
    expect(parametroUrl('q')).toBe('NAV-SIL');

    await user.clear(screen.getByLabelText('Filtrar por nombre o referencia'));
    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    await user.selectOptions(screen.getByLabelText('Modalidad'), 'alquiler');
    expect(nombres()).toEqual(['Silla metal', 'Foco cine']);
    expect(parametroUrl('modalidad')).toBe('alquiler');

    await user.type(screen.getByLabelText('Precio máx (€)'), '15');
    expect(nombres()).toEqual(['Silla metal']);
    expect(parametroUrl('precioMax')).toBe('15');
  });

  it('pagina de 24 en 24 y "Cargar más piezas" muestra el resto', async () => {
    const user = userEvent.setup();
    const treinta = Array.from({ length: 30 }, (_, i) => pieza(`p-${i}`, `Mueble ${i + 1}`));
    await montar(treinta);

    expect(nombres()).toHaveLength(24);
    expect(screen.getByText('Mostrando 24 de 30 piezas')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cargar más piezas \(6 restantes\)/i }));
    expect(nombres()).toHaveLength(30);
    expect(screen.getByText('Mostrando 30 de 30 piezas')).toBeInTheDocument();
  });
});

describe('Catalog — selección compartida (?seleccion=)', () => {
  it('filtra el catálogo a los IDs de ?seleccion=, muestra banner con dossier, presupuesto y limpia con "Ver todo el catálogo"', async () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus: vi.fn(), print: vi.fn() });

    const user = userEvent.setup();
    await montar(
      [
        pieza('a', 'Aparador', 300, 20),
        pieza('b', 'Banco', 100, 10),
        pieza('c', 'Cómoda', 200, 15)
      ],
      { ruta: '/catalogo?seleccion=a,c' }
    );

    expect(nombres()).toEqual(['Aparador', 'Cómoda']);
    expect(screen.getByText('Selección compartida · 2 piezas')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Imprimir dossier' }));
    expect(doc.write).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto de rodaje' }));
    expect(screen.getByRole('dialog', { name: 'Presupuesto de rodaje' })).toBeInTheDocument();
    await user.click(screen.getByLabelText('Cerrar ventana'));

    await user.click(screen.getByRole('button', { name: 'Ver todo el catálogo' }));
    expect(parametroUrl('seleccion')).toBeNull();
    expect(nombres()).toEqual(['Aparador', 'Banco', 'Cómoda']);
  });
});

describe('Catalog — filtros Material / Época, chips activos y vistos recientemente', () => {
  it('oculta los selectores de Material y Época cuando el catálogo no tiene esos datos', async () => {
    const user = userEvent.setup();
    await montar(SIN_PRECIOS);
    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    expect(screen.queryByLabelText('Material')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Época')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Filtros activos' })).not.toBeInTheDocument();
  });

  it('extrae opciones únicas de Material y Época, sincroniza URL y permite quitar chips o limpiar todo', async () => {
    const user = userEvent.setup();
    await montar([
      { ...pieza('a', 'Aparador'), material: 'Roble', epoca: 'Años 60' },
      { ...pieza('b', 'Silla'), material: 'roble', epoca: 'Años 70' },
      { ...pieza('c', 'Lámpara'), material: 'Latón', epoca: 'Años 60' }
    ]);

    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    const selMaterial = screen.getByLabelText('Material');
    const selEpoca = screen.getByLabelText('Época');
    expect([...selMaterial.options].map((o) => o.value)).toEqual(['', 'Latón', 'Roble']);
    expect([...selEpoca.options].map((o) => o.value)).toEqual(['', 'Años 60', 'Años 70']);

    await user.selectOptions(selMaterial, 'Roble');
    expect(parametroUrl('material')).toBe('Roble');
    expect(nombres()).toEqual(['Aparador', 'Silla']);

    await user.selectOptions(selEpoca, 'Años 60');
    expect(parametroUrl('epoca')).toBe('Años 60');
    expect(nombres()).toEqual(['Aparador']);

    const chips = screen.getByRole('region', { name: 'Filtros activos' });
    expect(within(chips).getByRole('button', { name: 'Quitar filtro Material: Roble' })).toBeInTheDocument();
    expect(within(chips).getByRole('button', { name: 'Quitar filtro Época: Años 60' })).toBeInTheDocument();

    await user.click(within(chips).getByRole('button', { name: 'Quitar filtro Material: Roble' }));
    expect(parametroUrl('material')).toBeNull();
    expect(nombres()).toEqual(['Aparador', 'Lámpara']);

    await user.click(within(chips).getByRole('button', { name: 'Limpiar todo' }));
    expect(busquedaUrl()).toBe('');
    expect(nombres()).toEqual(['Aparador', 'Silla', 'Lámpara']);
  });

  it('muestra la sección Vistos recientemente al final del catálogo cuando hay historial', async () => {
    registrarVistoRecientemente('b');
    await montar([pieza('a', 'Aparador'), pieza('b', 'Banco')]);

    const recientes = screen.getByRole('region', { name: 'Vistos recientemente' });
    expect(within(recientes).getByText('Banco')).toBeInTheDocument();
  });

  it('filtra por ancho máximo en cm, sincroniza ?anchoMax= y muestra/quita el chip', async () => {
    const user = userEvent.setup();
    await montar([
      { ...pieza('a', 'Mesa compacta'), medidas: '90 x 50 x 75 cm' },
      { ...pieza('b', 'Aparador largo'), medidas: '180 x 45 x 85 cm' },
      { ...pieza('c', 'Pieza sin medidas'), medidas: '' }
    ]);

    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    const inputAncho = screen.getByLabelText('Ancho máx. (cm)');
    await user.type(inputAncho, '100');

    expect(parametroUrl('anchoMax')).toBe('100');
    expect(nombres()).toEqual(['Mesa compacta']);

    const chips = screen.getByRole('region', { name: 'Filtros activos' });
    const chipAncho = within(chips).getByRole('button', { name: 'Quitar filtro Ancho máx.: 100 cm' });
    expect(chipAncho).toBeInTheDocument();

    await user.click(chipAncho);
    expect(parametroUrl('anchoMax')).toBeNull();
    expect(nombres()).toEqual(['Mesa compacta', 'Aparador largo', 'Pieza sin medidas']);
  });

  it('oculta el campo Ancho máx. cuando ninguna pieza tiene ancho parseable', async () => {
    const user = userEvent.setup();
    await montar([pieza('a', 'Lámpara'), pieza('b', 'Espejo')]);
    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    expect(screen.queryByLabelText('Ancho máx. (cm)')).not.toBeInTheDocument();
  });
});

describe('Catalog — panel de filtros en 2 niveles y cabecera compacta', () => {
  const MUEBLES_COMPLETOS = [
    {
      ...pieza('a', 'Mesa de roble', 300, 20),
      material: 'Roble',
      epoca: 'Años 60',
      medidas: '90 x 50 x 75 cm'
    },
    {
      ...pieza('b', 'Silla metal', 150, 12),
      material: 'Acero',
      epoca: 'Años 70',
      medidas: '45 x 45 x 85 cm',
      estado: 'vendido'
    }
  ];

  it('colapsa el nivel 2 por defecto, muestra recuento en cabecera, alterna aria-expanded/badge y permite cierre manual con filtros activos', async () => {
    const user = userEvent.setup();
    await montar(MUEBLES_COMPLETOS);

    expect(document.querySelector('.catalog-header-count')).toHaveTextContent('2 piezas');
    expect(document.querySelector('#catalog-advanced-filters')).not.toBeInTheDocument();

    const btnFiltros = screen.getByRole('button', { name: 'Filtros' });
    expect(btnFiltros).toHaveAttribute('aria-expanded', 'false');
    expect(btnFiltros).toHaveAttribute('aria-controls', 'catalog-advanced-filters');
    expect(btnFiltros).not.toHaveAttribute('aria-label');
    expect(document.querySelector('.catalog-filters-count')).not.toBeInTheDocument();

    await user.click(btnFiltros);
    expect(btnFiltros).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('#catalog-advanced-filters')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Material'), 'Roble');
    await user.click(screen.getByRole('checkbox', { name: 'Disponible' }));
    expect(document.querySelector('.catalog-header-count')).toHaveTextContent('1 pieza');

    const btnConContador = screen.getByRole('button', { name: 'Filtros (2 activos)' });
    expect(btnConContador.querySelector('.catalog-filters-count')).toHaveTextContent('2');

    // Cierre manual con filtros activos: permanece cerrado sin reabrirse solo
    await user.click(btnConContador);
    expect(btnConContador).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelector('#catalog-advanced-filters')).not.toBeInTheDocument();
  });

  it.each([
    ['?material=Roble', 'Roble'],
    ['?epoca=A%C3%B1os%2060', 'Años 60'],
    ['?modalidad=alquiler', 'alquiler'],
    ['?precioMax=300', '300'],
    ['?anchoMax=100', '100'],
    ['?disponible=1', null]
  ])('autoabre el nivel 2 al entrar con %s en la URL', async (query) => {
    await montar(MUEBLES_COMPLETOS, { ruta: `/catalogo${query}` });

    const btnFiltros = screen.getByRole('button', { name: 'Filtros (1 activos)' });
    expect(btnFiltros).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('#catalog-advanced-filters')).toBeInTheDocument();
    expect(btnFiltros.querySelector('.catalog-filters-count')).toHaveTextContent('1');
  });

  it('autoabre el nivel 2 cuando un filtro avanzado de la URL pasa a estar activo tras montar', async () => {
    const user = userEvent.setup();
    const NavegadorPrueba = () => {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate('/catalogo?modalidad=alquiler')}>
          Ir a alquiler
        </button>
      );
    };
    getMuebles.mockResolvedValue(MUEBLES_COMPLETOS);
    getCategorias.mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={['/catalogo']}>
        <CartContext.Provider value={{ addToCart: vi.fn() }}>
          <FavoritesContext.Provider value={{ favorites: [], toggleFavorite: vi.fn(), isFavorite: () => false }}>
            <NavegadorPrueba />
            <Catalog />
          </FavoritesContext.Provider>
        </CartContext.Provider>
      </MemoryRouter>
    );
    await screen.findByRole('heading', { level: 2, name: 'Mesa de roble' });
    expect(document.querySelector('#catalog-advanced-filters')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ir a alquiler' }));
    expect(document.querySelector('#catalog-advanced-filters')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros (1 activos)' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('muestra el botón de reinicio en estado vacío cuando ?anchoMax= deja 0 resultados', async () => {
    const user = userEvent.setup();
    getMuebles.mockResolvedValue(MUEBLES_COMPLETOS);
    getCategorias.mockResolvedValue([]);
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/catalogo?anchoMax=10']}>
          <CartContext.Provider value={{ addToCart: vi.fn() }}>
            <FavoritesContext.Provider value={{ favorites: [], toggleFavorite: vi.fn(), isFavorite: () => false }}>
              <Catalog />
              <BusquedaActual />
            </FavoritesContext.Provider>
          </CartContext.Provider>
        </MemoryRouter>
      );
    });

    expect(await screen.findByRole('heading', { name: 'No hay productos en esta categoría' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver todo el catálogo' }));
    expect(busquedaUrl()).toBe('');
    expect(await screen.findByRole('heading', { level: 2, name: 'Mesa de roble' })).toBeInTheDocument();
  });
});

describe('Catalog — orden ?orden=recientes y Modo Proyecto / Selección en Favoritos', () => {
  it('ordena por "Más recientes" (?orden=recientes) dejando los sin fecha al final', async () => {
    const user = userEvent.setup();
    await montar([
      { ...pieza('a', 'Antigua'), created_at: '2026-01-01T10:00:00Z' },
      { ...pieza('b', 'Sin fecha'), created_at: null },
      { ...pieza('c', 'Reciente'), created_at: '2026-12-01T10:00:00Z' }
    ]);

    await user.selectOptions(selectorOrden(), 'recientes');
    expect(parametroUrl('orden')).toBe('recientes');
    expect(nombres()).toEqual(['Reciente', 'Antigua', 'Sin fecha']);
  });

  it('en /catalogo?favorites=true sin login muestra barra de proyecto con copiar enlace, dossier PDF (con ocultar precios), presupuesto y WhatsApp', async () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    const openSpy = vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus: vi.fn(), print: vi.fn() });
    const showToast = vi.fn();
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    getMuebles.mockResolvedValue([
      conReferencia('a', 'Sofá Chester', 'NAV-SOF-001', { precio_venta: 900, precio_alquiler_dia: 55 }),
      conReferencia('b', 'Silla Thonet', 'NAV-SIL-002', { precio_venta: 120 }),
      conReferencia('c', 'Mesa descartada', 'NAV-MES-003')
    ]);
    getCategorias.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/catalogo?favorites=true']}>
        <ToastContext.Provider value={{ showToast }}>
          <CartContext.Provider value={{ addToCart: vi.fn() }}>
            <FavoritesContext.Provider value={{ favorites: ['a', 'b'], toggleFavorite: vi.fn(), isFavorite: () => false }}>
              <Catalog />
            </FavoritesContext.Provider>
          </CartContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>
    );

    await screen.findByRole('heading', { level: 2, name: 'Sofá Chester' });
    const toolbar = screen.getByRole('region', { name: 'Proyecto / Selección (2)' });
    expect(toolbar).toBeInTheDocument();

    await user.click(within(toolbar).getByRole('button', { name: 'Copiar enlace de selección' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/catalogo?seleccion=a,b'));
    expect(showToast).toHaveBeenCalledWith('Enlace de selección copiado al portapapeles.', 'success');

    // Descargar dossier con precios
    await user.click(within(toolbar).getByRole('button', { name: 'Descargar dossier PDF' }));
    expect(doc.write.mock.calls[0][0]).toContain('900 €');

    // Activar Ocultar precios -> afecta al dossier PDF y al enlace WhatsApp
    await user.click(within(toolbar).getByLabelText('Ocultar precios'));
    await user.click(within(toolbar).getByRole('button', { name: 'Descargar dossier PDF' }));
    expect(doc.write.mock.calls[1][0]).not.toContain('900 €');

    const wa = within(toolbar).getByRole('link', { name: 'Enviar selección por WhatsApp' });
    expect(wa).toHaveAttribute('target', '_blank');
    const waText = decodeURIComponent(wa.getAttribute('href'));
    expect(waText).toContain('Sofá Chester');
    expect(waText).toContain('NAV-SOF-001');
    expect(waText).not.toContain('900 €');

    // Pedir presupuesto de rodaje
    await user.click(within(toolbar).getByRole('button', { name: 'Pedir presupuesto de rodaje' }));
    expect(screen.getByRole('dialog', { name: 'Presupuesto de rodaje' })).toBeInTheDocument();

    openSpy.mockRestore();
  });
});

