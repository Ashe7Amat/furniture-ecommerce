import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import EditarMuebleModal from './EditarMuebleModal';
import { ToastContext } from '../../../context/ToastContext';
import { BRAND } from '../../../theme/brand.config';

vi.mock('../../../services/api', () => ({ updateMueble: vi.fn() }));

const EditorConEstado = ({ inicial }) => {
  const [mueble, setMueble] = useState(inicial);
  const [archivos, setArchivos] = useState([]);
  return (
    <ToastContext.Provider value={{ showToast: vi.fn() }}>
      <EditarMuebleModal
        mueble={mueble}
        setMueble={setMueble}
        archivosNuevos={archivos}
        setArchivosNuevos={setArchivos}
        categorias={[{ id: 1, nombre: 'Sillas', categoria_padre_id: null }]}
        confirmarBorrado={vi.fn()}
        onGuardado={vi.fn()}
        onCerrar={vi.fn()}
      />
    </ToastContext.Provider>
  );
};

describe('EditarMuebleModal — vista previa OG / WhatsApp en vivo', () => {
  it('muestra dominio, título OG, descripción truncada a 150 chars, precio e imagen decorativa', () => {
    const descLarga =
      'Pieza original restaurada a mano en nuestro taller con acabado al aceite natural y herrajes de latón macizo conservados de época para proyectos de interiorismo y rodajes exigentes.';

    render(
      <EditorConEstado
        inicial={{
          id: 'm1',
          nombre: 'Consola art déco',
          categoria: 'Sillas',
          descripcion: descLarga,
          precio_venta: 1450,
          imagenes: ['https://img.test/consola.jpg']
        }}
      />
    );

    const preview = screen.getByRole('region', {
      name: 'Vista previa en WhatsApp y redes sociales'
    });
    expect(within(preview).getByText(BRAND.dominio)).toBeInTheDocument();
    expect(within(preview).getByText(`Consola art déco | ${BRAND.nombre}`)).toBeInTheDocument();
    expect(within(preview).getByText('1450 €')).toBeInTheDocument();

    const descEl = preview.querySelector('.og-preview-desc');
    expect(descEl.textContent.length).toBeLessThanOrEqual(150);
    expect(descEl.textContent.endsWith('…')).toBe(true);

    const img = preview.querySelector('img.og-preview-img');
    expect(img).toHaveAttribute('src', 'https://img.test/consola.jpg');
    expect(img).toHaveAttribute('alt', '');
  });

  it('se actualiza en vivo al editar nombre, descripción y precio, y no renderiza <img> si no hay fotos', async () => {
    const user = userEvent.setup();
    render(
      <EditorConEstado
        inicial={{
          id: 'm2',
          nombre: '',
          categoria: 'Sillas',
          descripcion: '',
          precio_venta: '',
          imagenes: []
        }}
      />
    );

    const preview = screen.getByRole('region', {
      name: 'Vista previa en WhatsApp y redes sociales'
    });
    expect(preview.querySelector('img')).toBeNull();
    expect(within(preview).getByText(`${BRAND.nombre} | ${BRAND.nombre}`)).toBeInTheDocument();
    expect(
      within(preview).getByText(`${BRAND.nombre} · ${BRAND.eslogan} (${BRAND.contacto.ciudad}).`)
    ).toBeInTheDocument();

    const form = preview.closest('form');
    const nombreInput = form.querySelectorAll('input[type="text"]')[1];
    const descInput = form.querySelector('textarea');
    const precioInput = form.querySelectorAll('input[type="number"]')[0];

    await user.type(nombreInput, 'Butaca club');
    expect(within(preview).getByText(`Butaca club | ${BRAND.nombre}`)).toBeInTheDocument();
    expect(
      within(preview).getByText(
        `Butaca club — disponible en ${BRAND.nombre} (${BRAND.contacto.ciudad}).`
      )
    ).toBeInTheDocument();

    await user.type(descInput, 'Piel envejecida original');
    expect(
      within(preview).getByText(
        `Butaca club. Piel envejecida original. Disponible en ${BRAND.nombre}.`
      )
    ).toBeInTheDocument();

    await user.type(precioInput, '890');
    expect(within(preview).getByText('890 €')).toBeInTheDocument();
  });
});
