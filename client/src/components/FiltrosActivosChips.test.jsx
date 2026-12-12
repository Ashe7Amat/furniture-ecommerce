import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FiltrosActivosChips from './FiltrosActivosChips';

describe('FiltrosActivosChips', () => {
  it('no renderiza nada cuando no hay filtros activos', () => {
    const { container } = render(<FiltrosActivosChips />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra chips removibles para todos los filtros activos y "Limpiar todo"', async () => {
    const user = userEvent.setup();
    const onQuitar = vi.fn();
    const onLimpiarTodo = vi.fn();

    render(
      <FiltrosActivosChips
        categoria="Sillas"
        busqueda="roble"
        material="Roble"
        epoca="Años 60"
        modalidad="compra"
        precioMax="500"
        soloDisponibles={true}
        orden="referencia_asc"
        onQuitar={onQuitar}
        onLimpiarTodo={onLimpiarTodo}
      />
    );

    expect(screen.getByRole('button', { name: 'Quitar filtro Catálogo: Sillas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Búsqueda: roble' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Material: Roble' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Época: Años 60' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Modalidad: En venta' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Precio máx.: 500 €' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Disponible: Solo disponibles' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Orden: Referencia (A-Z)' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quitar filtro Material: Roble' }));
    expect(onQuitar).toHaveBeenCalledWith('material');

    await user.click(screen.getByRole('button', { name: 'Limpiar todo' }));
    expect(onLimpiarTodo).toHaveBeenCalledTimes(1);
  });

  it('soporta favoritos, modalidad alquiler y orden desconocido', () => {
    render(
      <FiltrosActivosChips
        favoritos={true}
        modalidad="alquiler"
        orden="personalizado"
      />
    );

    expect(screen.getByRole('button', { name: 'Quitar filtro Catálogo: Favoritos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Modalidad: En alquiler' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtro Orden: personalizado' })).toBeInTheDocument();
  });

  it('muestra "Más recientes" para el orden recientes', () => {
    render(<FiltrosActivosChips orden="recientes" />);
    expect(screen.getByRole('button', { name: 'Quitar filtro Orden: Más recientes' })).toBeInTheDocument();
  });
});
