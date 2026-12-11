import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getMensajes, getAdminNewsletter, exportarNewsletterCsv } from '../../services/api';
import { descargarArchivo } from '../../utils/descargarArchivo';
import { renderAdmin, irAPestana, CATEGORIAS } from '../adminTestUtils';

vi.mock('../../services/api');
vi.mock('../../utils/descargarArchivo');

const SUSCRIPTORES = [
  { id: 'n-1', email: 'ana@example.com', created_at: '2026-12-01T10:00:00Z' },
  { id: 'n-2', email: 'luis@example.com', created_at: '2026-12-02T11:30:00Z' }
];

const abrirSuscriptores = async (respuesta = { total: 2, suscriptores: SUSCRIPTORES }) => {
  const user = userEvent.setup();
  getMensajes.mockResolvedValue([]);
  getAdminNewsletter.mockResolvedValue(respuesta);
  const datos = await renderAdmin({ categorias: CATEGORIAS });
  await irAPestana(user, /^Mensajes/);
  await user.click(screen.getByRole('tab', { name: 'Suscriptores newsletter' }));
  return { ...datos, user };
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('Panel Mensajes — Suscriptores newsletter', () => {
  it('muestra recuento, tabla de suscriptores y permite volver a mensajes', async () => {
    const { user } = await abrirSuscriptores();

    expect(getAdminNewsletter).toHaveBeenCalledTimes(1);
    expect(screen.getByText('2 suscriptores')).toBeInTheDocument();
    const tabla = screen.getByRole('table');
    expect(within(tabla).getByText('ana@example.com')).toBeInTheDocument();
    expect(within(tabla).getByText('luis@example.com')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Mensajes de contacto' }));
    expect(screen.getByText('Todavía no ha llegado ningún mensaje.')).toBeInTheDocument();
  });

  it('en singular y lista vacía enseña los textos adecuados', async () => {
    await abrirSuscriptores({ total: 1, suscriptores: [SUSCRIPTORES[0]] });
    expect(screen.getByText('1 suscriptor')).toBeInTheDocument();
  });

  it('sin suscriptores enseña la nota vacía', async () => {
    await abrirSuscriptores({ total: 0, suscriptores: [] });
    expect(screen.getByText('0 suscriptores')).toBeInTheDocument();
    expect(screen.getByText('Todavía no hay suscriptores en la newsletter.')).toBeInTheDocument();
  });

  it('si falla la carga muestra alerta y permite reintentar', async () => {
    const { user } = await abrirSuscriptores(null);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los suscriptores.');
    getAdminNewsletter.mockResolvedValue({ total: 1, suscriptores: [SUSCRIPTORES[0]] });
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('ana@example.com')).toBeInTheDocument();
  });

  it('exporta los suscriptores a CSV y avisa con toast de éxito o error', async () => {
    const blob = new Blob(['csv']);
    exportarNewsletterCsv.mockResolvedValue({ blob, nombreArchivo: 'newsletter-nave5-2026-12-10.csv' });
    const { user, showToast } = await abrirSuscriptores();

    await user.click(screen.getByRole('button', { name: 'Exportar newsletter (CSV)' }));

    expect(exportarNewsletterCsv).toHaveBeenCalledTimes(1);
    expect(descargarArchivo).toHaveBeenCalledWith(blob, 'newsletter-nave5-2026-12-10.csv');
    expect(showToast).toHaveBeenCalledWith('Suscriptores exportados', 'success');

    exportarNewsletterCsv.mockResolvedValue(null);
    await user.click(screen.getByRole('button', { name: 'Exportar newsletter (CSV)' }));
    expect(showToast).toHaveBeenCalledWith('No se pudieron exportar los suscriptores', 'error');
  });
});
