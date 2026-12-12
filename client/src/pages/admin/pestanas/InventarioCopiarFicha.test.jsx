import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAdmin, irAPestana, CATEGORIAS } from '../../adminTestUtils';
import { BRAND } from '../../../theme/brand.config';

vi.mock('../../../services/api');

const MUEBLES_TEST = [
  {
    id: '123e4567-e89b-12d3-a456-426614174000',
    nombre: 'Silla Tolix Verde',
    referencia: 'NAV-SIL-001',
    categoria: 'Sillas',
    estado: 'disponible',
    medidas: '45 x 45 x 85 cm',
    precio_venta: 180,
    precio_alquiler_dia: 25,
    imagenes: [],
    descripcion: 'Acero lacado original.'
  },
  {
    id: 'm2',
    nombre: 'Mesa de roble',
    referencia: 'NAV-MES-004',
    categoria: 'Mesas',
    estado: 'disponible',
    medidas: null,
    precio_venta: 650,
    precio_alquiler_dia: null,
    imagenes: [],
    descripcion: 'Mesa sólida 180 x 90 x 76 cm.'
  }
];

const abrirInventario = async () => {
  const user = userEvent.setup();
  const utils = await renderAdmin({ muebles: MUEBLES_TEST, categorias: CATEGORIAS });
  await irAPestana(user, 'Gestionar Inventario');
  return { user, ...utils };
};

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Inventario — Copiar ficha', () => {
  it('copia la ficha formateada al portapapeles, muestra toast de éxito y vuelve de "Copiado" a "Copiar ficha" a los 2s', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { showToast } = await abrirInventario();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    vi.useFakeTimers();

    const btn = screen.getByRole('button', { name: 'Copiar ficha de Silla Tolix Verde' });
    expect(btn).toHaveTextContent('Copiar ficha');

    await act(async () => {
      fireEvent.click(btn);
    });

    expect(writeText).toHaveBeenCalledWith(
      [
        'Silla Tolix Verde (Ref. NAV-SIL-001)',
        'Medidas: 45 x 45 x 85 cm',
        'Precio: 180 €',
        'Alquiler: 25 €/día',
        `${BRAND.web}/mueble/silla-tolix-verde-123e4567-e89b-12d3-a456-426614174000`
      ].join('\n')
    );
    expect(showToast).toHaveBeenCalledWith('Ficha copiada al portapapeles', 'success');
    expect(btn).toHaveTextContent('Copiado');
    expect(btn).toHaveClass('is-copied');

    // Al copiar otra fila antes de 2s, reemplaza el temporizador anterior
    const btn2 = screen.getByRole('button', { name: 'Copiar ficha de Mesa de roble' });
    await act(async () => {
      fireEvent.click(btn2);
    });
    expect(btn2).toHaveTextContent('Copiado');
    expect(btn).toHaveTextContent('Copiar ficha');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(btn2).toHaveTextContent('Copiar ficha');
    expect(btn2).not.toHaveClass('is-copied');
  });

  it('muestra toast de error si fallan clipboard y execCommand', async () => {
    const { user, showToast } = await abrirInventario();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
      configurable: true
    });
    document.execCommand = vi.fn().mockReturnValue(false);

    const btn = screen.getByRole('button', { name: 'Copiar ficha de Silla Tolix Verde' });
    await user.click(btn);

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith('No se pudo copiar la ficha', 'error');
    });
    expect(btn).toHaveTextContent('Copiar ficha');
    expect(btn).not.toHaveClass('is-copied');
  });

  it('copia las fichas seleccionadas en lote desde .bulk-actions y muestra toast con el recuento', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { user, showToast } = await abrirInventario();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar Silla Tolix Verde' }));
    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar Mesa de roble' }));
    await user.click(screen.getByRole('button', { name: 'Copiar fichas' }));

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith('2 fichas copiadas al portapapeles', 'success');
    });
    expect(writeText).toHaveBeenCalledWith(
      [
        [
          'Silla Tolix Verde (Ref. NAV-SIL-001)',
          'Medidas: 45 x 45 x 85 cm',
          'Precio: 180 €',
          'Alquiler: 25 €/día',
          `${BRAND.web}/mueble/silla-tolix-verde-123e4567-e89b-12d3-a456-426614174000`
        ].join('\n'),
        [
          'Mesa de roble (Ref. NAV-MES-004)',
          'Medidas: 180 x 90 x 76 cm',
          'Precio: 650 €',
          `${BRAND.web}/mueble/mesa-de-roble-m2`
        ].join('\n')
      ].join('\n\n---\n\n')
    );
  });

  it('muestra toast de error si falla la copia en lote de fichas', async () => {
    const { user, showToast } = await abrirInventario();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
      configurable: true
    });
    document.execCommand = vi.fn().mockReturnValue(false);

    await user.click(screen.getByRole('checkbox', { name: 'Seleccionar Silla Tolix Verde' }));
    await user.click(screen.getByRole('button', { name: 'Copiar fichas' }));

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith('No se pudieron copiar las fichas', 'error');
    });
  });
});
