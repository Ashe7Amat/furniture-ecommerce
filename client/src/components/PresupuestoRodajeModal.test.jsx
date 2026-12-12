import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PresupuestoRodajeModal from './PresupuestoRodajeModal';
import { enviarContacto } from '../services/api';
import { trackEvent } from '../utils/analytics';
import { LanguageProvider } from '../context/LanguageContext';
import { CLAVE_IDIOMA } from '../i18n/traducciones';

vi.mock('../services/api', () => ({
  enviarContacto: vi.fn()
}));

vi.mock('../utils/analytics', () => ({
  trackEvent: vi.fn()
}));

const PIEZAS = [
  { id: 'p1', nombre: 'Sofá Chester', referencia: 'NAV-SOF-001', precio_alquiler_dia: 60 },
  { id: 'p2', nombre: 'Mesa auxiliar', referencia: 'NAV-MES-002', precio_alquiler_dia: 25 },
  { id: 'p3', nombre: 'Lámpara vintage', referencia: null, precio_alquiler_dia: null }
];

describe('PresupuestoRodajeModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calcula días de rodaje y total estimado para 1 solo día cuando inicio y fin coinciden', async () => {
    enviarContacto.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<PresupuestoRodajeModal piezas={PIEZAS} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText('Nombre completo'), 'Lucía');
    await user.type(screen.getByLabelText('Correo electrónico'), 'lucia@rodaje.es');
    fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-11-10' } });

    expect(screen.getByText('1 día')).toBeInTheDocument();
    expect(screen.getByText('85 €')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));
    const enviado = enviarContacto.mock.calls[0][0].mensaje;
    expect(enviado).toContain('Del 2026-11-10 al 2026-11-10 (1 día)');
    expect(enviado).toContain('Total estimado alquiler: 85 € (1 día)');
  });

  it('muestra piezas seleccionadas, recalcula totales al indicar fechas y envía el mensaje estructurado', async () => {
    enviarContacto.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<PresupuestoRodajeModal piezas={PIEZAS} onClose={onClose} />);

    expect(screen.getByRole('dialog', { name: 'Presupuesto de rodaje' })).toBeInTheDocument();
    expect(screen.getByText(/3 piezas seleccionadas/)).toBeInTheDocument();
    expect(screen.getByText('60 €/día')).toBeInTheDocument();
    expect(screen.getByText('A consultar')).toBeInTheDocument();
    expect(screen.getByText('85 €/día')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nombre completo'), 'Elena Director');
    await user.type(screen.getByLabelText('Correo electrónico'), 'elena@rodaje.es');
    await user.type(screen.getByLabelText('Productora / Estudio'), 'Estudio Norte');
    fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-11-12' } });
    await user.type(screen.getByLabelText('Notas del rodaje'), 'Plató 2, carga a las 8h');

    expect(screen.getByText('3 días')).toBeInTheDocument();
    expect(screen.getByText('255 €')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));

    expect(enviarContacto).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Elena Director',
        email: 'elena@rodaje.es',
        web: '',
        mensaje: expect.stringContaining('Estudio Norte')
      })
    );
    const enviado = enviarContacto.mock.calls[0][0].mensaje;
    expect(enviado).toContain('Del 2026-11-10 al 2026-11-12 (3 días)');
    expect(enviado).toContain('Sofá Chester [Ref. NAV-SOF-001] — 60 €/día');
    expect(enviado).toContain('Lámpara vintage — A consultar');
    expect(enviado).toContain('Total estimado alquiler: 255 € (3 días)');
    expect(enviado).toContain('Plató 2, carga a las 8h');

    expect(trackEvent).toHaveBeenCalledWith('solicitar_presupuesto_rodaje', {
      total_piezas: 3,
      dias: 3,
      total_estimado: 255
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Solicitud enviada');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('valida nombre, email, fechas incompletas y fecha fin anterior a inicio', async () => {
    const user = userEvent.setup();
    render(<PresupuestoRodajeModal piezas={[PIEZAS[0]]} onClose={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Indica tu nombre.');

    await user.type(screen.getByLabelText('Nombre completo'), 'Marcos');
    await user.type(screen.getByLabelText('Correo electrónico'), 'mal');
    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Indica un correo electrónico válido.');

    await user.clear(screen.getByLabelText('Correo electrónico'));
    await user.type(screen.getByLabelText('Correo electrónico'), 'marcos@estudio.es');
    fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: '2026-11-15' } });
    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Indica tanto la fecha de inicio como la de fin del rodaje.'
    );

    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-11-10' } });
    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'La fecha de fin no puede ser anterior a la de inicio.'
    );
    expect(enviarContacto).not.toHaveBeenCalled();
  });

  it('gestiona error del servidor, lista vacía y cierre con Escape o backdrop', async () => {
    enviarContacto.mockResolvedValue({ error: 'Límite de envíos alcanzado.' });
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<PresupuestoRodajeModal piezas={[PIEZAS[2]]} onClose={onClose} />);

    await user.type(screen.getByLabelText('Nombre completo'), 'Sofía');
    await user.type(screen.getByLabelText('Correo electrónico'), 'sofia@estudio.es');
    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Límite de envíos alcanzado.');

    await user.click(screen.getByLabelText('Cerrar ventana'));
    await user.keyboard('{Escape}');
    fireEvent.click(document.querySelector('.pr-overlay'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('rechaza enviar si piezas está vacío y envía sin fechas con "Por concretar" y "A consultar"', async () => {
    enviarContacto.mockResolvedValue({ success: true });
    const user = userEvent.setup();

    const { unmount } = render(<PresupuestoRodajeModal piezas={[]} onClose={vi.fn()} />);
    fireEvent.submit(document.querySelector('.pr-form'));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No hay piezas seleccionadas para presupuestar.'
    );
    unmount();

    render(<PresupuestoRodajeModal piezas={[PIEZAS[0], PIEZAS[2]]} onClose={vi.fn()} />);
    await user.type(screen.getByLabelText('Nombre completo'), 'Ana');
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@test.es');
    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));

    const msg = enviarContacto.mock.calls[0][0].mensaje;
    expect(msg).toContain('Fechas de rodaje: Por concretar');
    expect(msg).toContain('Total estimado alquiler: 60 €/día (según fechas finales)');
  });

  it('envía sin fechas ni tarifas publicadas indicando "A consultar"', async () => {
    enviarContacto.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<PresupuestoRodajeModal piezas={[PIEZAS[2]]} onClose={vi.fn()} />);
    await user.type(screen.getByLabelText('Nombre completo'), 'Luis');
    await user.type(screen.getByLabelText('Correo electrónico'), 'luis@test.es');
    await user.click(screen.getByRole('button', { name: 'Solicitar presupuesto' }));

    const msg = enviarContacto.mock.calls[0][0].mensaje;
    expect(msg).toContain('Total estimado alquiler: A consultar');
  });

  it('muestra el botón de WhatsApp en 1 clic con piezas, fechas, total y enlaces', () => {
    render(<PresupuestoRodajeModal piezas={PIEZAS} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Fecha de inicio'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-11-12' } });

    const wa = screen.getByRole('link', { name: 'Enviar resumen por WhatsApp' });
    expect(wa).toHaveAttribute('target', '_blank');
    expect(wa).toHaveAttribute('rel', 'noopener noreferrer');
    const text = decodeURIComponent(wa.getAttribute('href'));
    expect(text).toContain('Sofá Chester');
    expect(text).toContain('NAV-SOF-001');
    expect(text).toContain('255');
  });

  it.each([
    ['es', 'Enviar resumen por WhatsApp'],
    ['ca', 'Enviar resum per WhatsApp'],
    ['en', 'Send summary via WhatsApp'],
    ['fr', 'Envoyer le récapitulatif par WhatsApp']
  ])('traduce el botón de WhatsApp en %s', (idioma, etiqueta) => {
    localStorage.setItem(CLAVE_IDIOMA, idioma);
    render(
      <LanguageProvider>
        <PresupuestoRodajeModal piezas={[PIEZAS[0]]} onClose={vi.fn()} />
      </LanguageProvider>
    );
    expect(screen.getByRole('link', { name: etiqueta })).toBeInTheDocument();
  });
});
