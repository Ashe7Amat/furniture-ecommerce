import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import EscalaVisual from './EscalaVisual';

describe('EscalaVisual', () => {
  it('renderiza SVG accesible comparando dimensiones de 3 ejes frente a 175 cm', () => {
    render(
      <EscalaVisual
        medidas="120 x 45 x 85 cm"
        nombre="Aparador de roble"
      />
    );

    const svg = screen.getByRole('img', {
      name: /Escala visual de Aparador de roble: 120 cm ancho · 45 cm fondo · 85 cm alto frente a una figura humana de 175 cm/i
    });
    expect(svg).toBeInTheDocument();
    expect(screen.getByText('Escala aproximada frente a una persona (175 cm)')).toBeInTheDocument();
    expect(screen.getByText('175 cm')).toBeInTheDocument();
    expect(screen.getByText('85 cm')).toBeInTheDocument();
    expect(screen.getByText('120 × 45 cm')).toBeInTheDocument();
    expect(screen.getByText('120 cm ancho · 45 cm fondo · 85 cm alto')).toBeInTheDocument();
  });

  it('funciona con medidas de 2 ejes y con medida simple extraída de descripción', () => {
    const { rerender } = render(<EscalaVisual medidas="80 x 50 cm" nombre="Mesa" />);
    expect(screen.getByText('80 cm')).toBeInTheDocument();
    expect(screen.getByText('50 cm')).toBeInTheDocument();

    rerender(<EscalaVisual medidas="" descripcion="Espejo redondo 90 cm" nombre="Espejo" />);
    expect(screen.getByText('90 cm')).toBeInTheDocument();
    expect(screen.getByText('90 cm alto')).toBeInTheDocument();
  });

  it('escala piezas altas (> 175 cm) manteniendo la proporción dentro del viewBox', () => {
    render(<EscalaVisual medidas="100 x 50 x 220 cm" nombre="Armario alto" />);
    const rect = document.querySelector('.escala-pieza');
    const altoPieza = Number(rect.getAttribute('height'));
    expect(altoPieza).toBeLessThanOrEqual(112.1);
    expect(altoPieza).toBeGreaterThan(80);
  });

  it('no renderiza nada cuando no hay dimensiones parseables', () => {
    const { container } = render(
      <EscalaVisual medidas="Medidas bajo consulta" descripcion="Sin medidas" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('no renderiza nada si se pasan dimensiones inválidas directamente', () => {
    const { container } = render(
      <EscalaVisual dimensiones={{ alto: null, ancho: null, fondo: null }} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
