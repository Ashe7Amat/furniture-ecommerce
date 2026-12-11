import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getMuebles, updateMueble, getMetricasDashboard } from '../../services/api';
import { renderAdmin, irAPestana, CATEGORIAS } from '../adminTestUtils';
import { leerStock, stockDe } from './saludCatalogo';

vi.mock('../../services/api');

const mueble = (id, nombre, extra = {}) => ({
  id,
  nombre,
  categoria: 'Sillas',
  categoria_id: 11,
  estado: 'disponible',
  precio_venta: 120,
  precio_alquiler_dia: null,
  stock: 2,
  material: 'Roble macizo',
  epoca: 'Años 60',
  medidas: '45 x 45 x 80 cm',
  imagenes: ['https://img.test/1.jpg', 'https://img.test/2.jpg'],
  ...extra
});

const CATALOGO = [
  mueble('m1', 'Silla Completa'),
  mueble('m2', 'Mesa Agotada', { stock: 0, material: 'Hierro', epoca: null, medidas: '120 x 80 x 75 cm' }),
  mueble('m3', 'Lámpara Sin Medidas', { stock: 4, material: null, epoca: 'Años 70', medidas: '', imagenes: ['https://img.test/a.jpg'] }),
  mueble('m4', 'Aparador Sin Ficha', { stock: undefined, material: null, epoca: null, medidas: null, imagenes: [] })
];

const abrirInventario = async (muebles = CATALOGO) => {
  const user = userEvent.setup();
  const utils = await renderAdmin({ muebles, categorias: CATEGORIAS });
  await irAPestana(user, 'Gestionar Inventario');
  return { user, ...utils };
};

const fila = (nombre) =>
  within(screen.getByRole('checkbox', { name: `Seleccionar ${nombre}` }).closest('.inventory-list-item'));

beforeEach(() => {
  vi.resetAllMocks();
});

describe('saludCatalogo — helpers de stock', () => {
  it('stockDe devuelve 1 por defecto si falta el campo y conserva 0 si está agotado', () => {
    expect(stockDe(undefined)).toBe(1);
    expect(stockDe(null)).toBe(1);
    expect(stockDe('')).toBe(1);
    expect(stockDe(0)).toBe(0);
    expect(stockDe('5')).toBe(5);
  });

  it('leerStock valida enteros entre 0 y 9999', () => {
    expect(leerStock('0')).toEqual({ valor: 0 });
    expect(leerStock('12')).toEqual({ valor: 12 });
    expect(leerStock('')).toHaveProperty('error');
    expect(leerStock('-1')).toHaveProperty('error');
    expect(leerStock('1.5')).toHaveProperty('error');
    expect(leerStock('10000')).toHaveProperty('error');
  });
});

describe('StockEditable y columnas de ficha técnica en Inventario', () => {
  it('muestra stock, material, época y medidas (y "Sin ficha" cuando faltan)', async () => {
    await abrirInventario();

    expect(fila('Silla Completa').getByText('2 uds.')).toBeInTheDocument();
    expect(fila('Silla Completa').getByText('Roble macizo')).toBeInTheDocument();
    expect(fila('Silla Completa').getByText('Años 60')).toBeInTheDocument();
    expect(fila('Silla Completa').getByText('45 x 45 x 80 cm')).toBeInTheDocument();

    expect(fila('Mesa Agotada').getByText('0 uds.')).toHaveClass('is-agotado');
    expect(fila('Aparador Sin Ficha').getByText('1 ud.')).toBeInTheDocument();
    expect(fila('Aparador Sin Ficha').getByText('Sin ficha')).toBeInTheDocument();
  });

  it('permite editar el stock en línea con lápiz / Intro y recarga', async () => {
    updateMueble.mockResolvedValue({ success: true });
    const { user, showToast } = await abrirInventario();

    await user.click(fila('Silla Completa').getByRole('button', { name: 'Editar stock de Silla Completa' }));
    const campo = fila('Silla Completa').getByRole('spinbutton', { name: 'Stock de Silla Completa' });
    expect(campo).toHaveValue(2);

    getMuebles.mockResolvedValue(CATALOGO.map((m) => (m.id === 'm1' ? { ...m, stock: 5 } : m)));
    await user.clear(campo);
    await user.type(campo, '5{Enter}');

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Stock guardado', 'success'));
    expect(updateMueble).toHaveBeenCalledWith('m1', { stock: 5 });
    await waitFor(() => expect(fila('Silla Completa').getByText('5 uds.')).toBeInTheDocument());
  });

  it('doble clic abre el campo, Escape cancela, y blur sin cambios no guarda', async () => {
    const { user, showToast } = await abrirInventario();

    await user.dblClick(fila('Silla Completa').getByText('2 uds.'));
    const campo = fila('Silla Completa').getByRole('spinbutton', { name: 'Stock de Silla Completa' });
    await user.clear(campo);
    await user.type(campo, '9{Escape}');
    expect(updateMueble).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();

    await user.click(fila('Silla Completa').getByRole('button', { name: 'Editar stock de Silla Completa' }));
    await user.tab();
    expect(updateMueble).not.toHaveBeenCalled();
  });

  it('rechaza valores inválidos, evita doble guardado en Enter + blur y maneja fallo de API', async () => {
    const { user, showToast } = await abrirInventario();

    await user.click(fila('Silla Completa').getByRole('button', { name: 'Editar stock de Silla Completa' }));
    const campo = fila('Silla Completa').getByRole('spinbutton', { name: 'Stock de Silla Completa' });
    await user.clear(campo);
    await user.type(campo, '-3{Enter}');
    expect(showToast).toHaveBeenCalledWith('Stock no válido (entero entre 0 y 9999)', 'error');
    expect(updateMueble).not.toHaveBeenCalled();

    updateMueble.mockResolvedValueOnce(null);
    await user.click(fila('Silla Completa').getByRole('button', { name: 'Editar stock de Silla Completa' }));
    const campo2 = fila('Silla Completa').getByRole('spinbutton', { name: 'Stock de Silla Completa' });
    await user.clear(campo2);
    await user.type(campo2, '8');
    fireEvent.keyDown(campo2, { key: 'Enter' });
    fireEvent.blur(campo2);
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Error al guardar', 'error'));
    expect(updateMueble).toHaveBeenCalledTimes(1);
  });

  it('los filtros rápidos filtran por Stock agotado, Sin medidas y Sin 2ª foto', async () => {
    const { user } = await abrirInventario();

    await user.click(screen.getByRole('button', { name: /Stock agotado/ }));
    expect(screen.getByText('1 de 4 productos')).toBeInTheDocument();
    expect(screen.getByText('Mesa Agotada')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sin medidas/ }));
    expect(screen.getByText('2 de 4 productos')).toBeInTheDocument();
    expect(screen.getByText('Lámpara Sin Medidas')).toBeInTheDocument();
    expect(screen.getByText('Aparador Sin Ficha')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sin 2ª foto/ }));
    expect(screen.getByText('2 de 4 productos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(screen.getByText('4 de 4 productos')).toBeInTheDocument();
  });
});

describe('ResumenTab — tarjetas de salud del catálogo', () => {
  it('muestra Stock agotado, Sin medidas y Sin 2ª foto y navega al inventario filtrado', async () => {
    const user = userEvent.setup();
    getMetricasDashboard.mockResolvedValue(null);
    await renderAdmin({ muebles: CATALOGO, categorias: CATEGORIAS });

    const cardAgotado = screen.getByRole('button', { name: 'Filtrar piezas con stock agotado en inventario' });
    const cardMedidas = screen.getByRole('button', { name: 'Filtrar piezas sin medidas en inventario' });
    const cardFoto = screen.getByRole('button', { name: 'Filtrar piezas sin segunda foto en inventario' });

    expect(within(cardAgotado).getByRole('heading', { level: 3 })).toHaveTextContent('1');
    expect(within(cardMedidas).getByRole('heading', { level: 3 })).toHaveTextContent('2');
    expect(within(cardFoto).getByRole('heading', { level: 3 })).toHaveTextContent('2');

    await user.click(cardAgotado);
    expect(screen.getByRole('heading', { level: 2, name: 'Gestionar Inventario' })).toBeInTheDocument();
    expect(screen.getByText('1 de 4 productos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stock agotado/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
