import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMueble, updateMueble } from '../services/api';
import { renderAdmin, irAPestana, CATEGORIAS } from './adminTestUtils';

vi.mock('../services/api');

beforeEach(() => {
  vi.resetAllMocks();
});

describe('Admin — traducciones opcionales (CA / EN / FR)', () => {
  it('permite desplegar, rellenar y enviar traducciones opcionales al crear un mueble', async () => {
    createMueble.mockResolvedValue({ success: true, data: { id: 'nuevo' } });
    const user = userEvent.setup();
    await renderAdmin({ categorias: CATEGORIAS });
    await irAPestana(user, 'Añadir Mueble');

    await user.type(screen.getByPlaceholderText('Nombre del mueble'), 'Silla Bistro');
    await user.selectOptions(document.querySelector('[name="categoria"]'), 'Sillas');
    await user.type(screen.getByPlaceholderText('Descripción detallada'), 'Madera curvada');
    await user.upload(document.getElementById('mueble-file-input'), [new File(['x'], 'silla.jpg', { type: 'image/jpeg' })]);

    const toggle = screen.getByRole('button', { name: /Traducciones opcionales/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.type(screen.getByLabelText('Nombre (CA)'), 'Cadira Bistrot');
    await user.type(screen.getByLabelText('Nombre (EN)'), 'Bistro Chair');
    await user.type(screen.getByLabelText('Nombre (FR)'), 'Chaise Bistrot');
    await user.type(screen.getByLabelText('Material (FR)'), 'Hêtre massif');

    await act(async () => {
      fireEvent.submit(screen.getByRole('button', { name: 'Guardar Producto' }).closest('form'));
    });

    expect(createMueble).toHaveBeenCalledTimes(1);
    const enviado = createMueble.mock.calls[0][0];
    expect(JSON.parse(enviado.get('traducciones'))).toEqual({
      ca: { nombre: 'Cadira Bistrot' },
      en: { nombre: 'Bistro Chair' },
      fr: { nombre: 'Chaise Bistrot', material: 'Hêtre massif' },
    });
  });

  it('muestra y actualiza traducciones existentes en EditarMuebleModal', async () => {
    updateMueble.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    await renderAdmin({
      categorias: CATEGORIAS,
      muebles: [
        {
          id: 'm-trad',
          nombre: 'Aparador roble',
          categoria: 'Mesas',
          categoria_id: 12,
          descripcion: 'Restaurado',
          estado: 'disponible',
          imagenes: [],
          traducciones: {
            fr: { nombre: 'Buffet chêne', descripcion: 'Restauré à la main' },
          },
        },
      ],
    });

    await irAPestana(user, 'Gestionar Inventario');
    const fila = screen.getByRole('checkbox', { name: 'Seleccionar Aparador roble' }).closest('.inventory-list-item');
    await user.click(within(fila).getByRole('button', { name: 'Editar' }));

    const modalEl = screen.getByRole('heading', { level: 3, name: 'Editar Producto' }).closest('.admin-modal-content');
    const toggle = within(modalEl).getByRole('button', { name: /Traducciones opcionales.*\(1\/3\)/i });
    await user.click(toggle);

    expect(within(modalEl).getByLabelText('Nombre (FR)')).toHaveValue('Buffet chêne');
    await user.type(within(modalEl).getByLabelText('Nombre (EN)'), 'Oak sideboard');

    await user.click(within(modalEl).getByRole('button', { name: 'Guardar Cambios' }));
    await waitFor(() => expect(updateMueble).toHaveBeenCalledTimes(1));

    const enviado = updateMueble.mock.calls[0][1];
    expect(JSON.parse(enviado.get('traducciones'))).toEqual({
      en: { nombre: 'Oak sideboard' },
      fr: { nombre: 'Buffet chêne', descripcion: 'Restauré à la main' },
    });
  });
});
