import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AlquilerRodajes from './AlquilerRodajes';
import { BRAND } from '../theme/brand.config';

const renderPage = () =>
  render(
    <MemoryRouter>
      <AlquilerRodajes />
    </MemoryRouter>
  );

beforeEach(() => {
  document.title = '';
  document.head.querySelectorAll('link[rel="canonical"], meta').forEach((el) => el.remove());
});

describe('AlquilerRodajes', () => {
  it('muestra el título editorial, las condiciones reales y la logística con la marca', () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Alquiler para rodajes y eventos' })
    ).toBeInTheDocument();

    expect(screen.getByText('Tarifas por días')).toBeInTheDocument();
    expect(screen.getByText('Fianza reembolsable')).toBeInTheDocument();
    expect(screen.getByText('Recogida o transporte')).toBeInTheDocument();

    expect(screen.getByText(new RegExp(BRAND.contacto.direccion))).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(BRAND.contacto.ciudad)).length).toBeGreaterThanOrEqual(2);
  });

  it('explica los 3 pasos para producciones y estilistas', () => {
    renderPage();

    const pasosRegion = screen.getByRole('region', { name: 'Cómo alquilar en tres pasos' });
    const items = within(pasosRegion).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(pasosRegion).getByText('Selecciona tus piezas')).toBeInTheDocument();
    expect(within(pasosRegion).getByText('Confirma fechas y presupuesto')).toBeInTheDocument();
    expect(within(pasosRegion).getByText('Recogida o entrega en set')).toBeInTheDocument();
  });

  it('ofrece CTAs claros hacia el catálogo en alquiler y el contacto de alquiler', () => {
    renderPage();

    const enlacesCatalogo = screen
      .getAllByRole('link', { name: /catálogo en alquiler|piezas en alquiler/i });
    expect(enlacesCatalogo.length).toBeGreaterThanOrEqual(2);
    for (const enlace of enlacesCatalogo) {
      expect(enlace).toHaveAttribute('href', '/catalogo?modalidad=alquiler');
    }

    const enlacesContacto = screen
      .getAllByRole('link', { name: /solicitar presupuesto|contactar para alquiler/i });
    expect(enlacesContacto.length).toBeGreaterThanOrEqual(2);
    for (const enlace of enlacesContacto) {
      expect(enlace).toHaveAttribute('href', '/contacto?asunto=alquiler');
    }
  });

  it('configura el SEO con canonical /alquiler-rodajes y jerarquía de encabezados limpia', () => {
    renderPage();

    expect(document.title).toBe(`Alquiler para rodajes y eventos | ${BRAND.nombre}`);
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${BRAND.web}/alquiler-rodajes`
    );

    const niveles = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]));
    expect(niveles[0]).toBe(1);
    expect(niveles.filter((n) => n === 1)).toHaveLength(1);
    for (let i = 1; i < niveles.length; i += 1) {
      expect(niveles[i]).toBeLessThanOrEqual(niveles[i - 1] + 1);
    }
  });
});
