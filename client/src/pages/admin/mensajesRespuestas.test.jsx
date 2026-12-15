// Panel "Mensajes": responder desde el panel (POST /api/admin/mensajes/:id/respuestas). La respuesta sale
// por email desde la dirección de la tienda, queda en el mensaje y el mensaje pasa a «Respondido».
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getMensajes, responderMensaje } from '../../services/api';
import { renderAdmin, irAPestana, barraLateral, CATEGORIAS } from '../adminTestUtils';

vi.mock('../../services/api');

const RESPUESTA_ANTIGUA = {
  id: 'r1',
  mensaje_id: 'c1',
  texto: 'Gracias a ti.\nUn saludo.',
  enviado_por: 'admin@nave5.test',
  created_at: '2026-10-01T12:30:00Z'
};
const MENSAJES = [
  {
    id: 'c2',
    nombre: 'Luis',
    email: 'luis@example.com',
    mensaje: '¿Sigue disponible el aparador?',
    leido: false,
    created_at: '2026-10-03T08:05:00Z',
    respuestas: []
  },
  {
    id: 'c1',
    nombre: 'Ana',
    email: 'ana@example.com',
    mensaje: 'Gracias',
    leido: true,
    created_at: '2026-10-01T10:00:00Z',
    respuestas: [RESPUESTA_ANTIGUA]
  },
  // Sin el campo (un servidor de antes): cuenta como sin respuestas.
  { id: 'c0', nombre: 'Eva', email: 'eva@example.com', mensaje: 'Hola', leido: true, created_at: '2026-09-30T10:00:00Z' }
];

beforeEach(() => {
  vi.resetAllMocks();
});

const abrirMensajes = async (mensajes = MENSAJES) => {
  const user = userEvent.setup();
  getMensajes.mockResolvedValue(mensajes);
  const datos = await renderAdmin({ categorias: CATEGORIAS });
  await irAPestana(user, /^Mensajes/);
  return { ...datos, user };
};
const filasTabla = () => screen.getAllByRole('row').slice(1);
const estadoDeFila = (fila) => within(fila).getAllByRole('cell')[4];
const campoRespuesta = (email) => screen.getByRole('textbox', { name: `Responder a ${email}` });

describe('Mensajes — estado «Respondido»', () => {
  it('la lista marca «Respondido» los que tienen respuesta; los demás siguen con Leído / Sin leer', async () => {
    await abrirMensajes();
    const [luis, ana, eva] = filasTabla();
    expect(estadoDeFila(luis)).toHaveTextContent('Sin leer');
    expect(estadoDeFila(ana)).toHaveTextContent('Respondido');
    expect(within(estadoDeFila(ana)).getByText('Respondido')).toHaveClass('mensaje-estado', 'respondido', 'admin-badge-success');
    expect(estadoDeFila(eva)).toHaveTextContent('Leído');
  });

  it('el filtro «Sin responder» quita los respondidos', async () => {
    const { user } = await abrirMensajes();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrar mensajes' }), 'sin-responder');
    expect(filasTabla().map((f) => within(f).getAllByRole('cell')[0].textContent)).toEqual(['Luis', 'Eva']);
  });

  it('con todo respondido y el filtro «Sin responder», lo dice', async () => {
    const { user } = await abrirMensajes([MENSAJES[1]]);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrar mensajes' }), 'sin-responder');
    expect(screen.getByText('No hay mensajes sin responder.')).toBeInTheDocument();
  });
});

describe('Mensajes — el mensaje con sus respuestas', () => {
  it('enseña la respuesta enviada con fecha, quién la mandó y el texto entero', async () => {
    const { user } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Ana' }));

    const dialogo = within(screen.getByRole('dialog', { name: 'Mensaje de Ana' }));
    const seccion = within(dialogo.getByRole('region', { name: 'Respuestas enviadas' }));
    expect(seccion.getByRole('heading', { name: 'Respuesta enviada' })).toBeInTheDocument();
    expect(seccion.getByText('1/10/26, 14:30 · admin@nave5.test')).toBeInTheDocument();
    expect(seccion.getByText(/Gracias a ti\.\s+Un saludo\./)).toBeInTheDocument();
    expect(dialogo.getByText('Respondido', { selector: 'dd' })).toBeInTheDocument();
  });

  it('con dos o más, el título va en plural', async () => {
    const segunda = { ...RESPUESTA_ANTIGUA, id: 'r2', texto: 'Otra', created_at: '2026-10-02T09:00:00Z' };
    const { user } = await abrirMensajes([{ ...MENSAJES[1], respuestas: [RESPUESTA_ANTIGUA, segunda] }]);
    await user.click(screen.getByRole('button', { name: 'Ana' }));
    expect(screen.getByRole('heading', { name: 'Respuestas enviadas' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').filter((li) => li.closest('.mensaje-respuestas'))).toHaveLength(2);
  });

  it('sin respuestas no hay sección', async () => {
    const { user } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Luis' }));
    expect(screen.queryByRole('region', { name: 'Respuestas enviadas' })).not.toBeInTheDocument();
  });
});

describe('Mensajes — responder', () => {
  it('la caja explica que sale desde la tienda; vacía (o solo espacios) no deja enviar', async () => {
    const { user } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Luis' }));

    expect(campoRespuesta('luis@example.com')).toHaveAccessibleDescription(
      'Le llega por email desde la dirección de la tienda, con su mensaje citado debajo. Tu correo personal no aparece.'
    );
    expect(campoRespuesta('luis@example.com')).toHaveAttribute('maxLength', '5000');
    const boton = screen.getByRole('button', { name: 'Enviar respuesta' });
    expect(boton).toBeDisabled();
    await user.type(campoRespuesta('luis@example.com'), '   ');
    expect(boton).toBeDisabled();
  });

  it('envía, añade la respuesta al mensaje, lo deja leído y «Respondido», vacía la caja y avisa', async () => {
    const nueva = {
      id: 'r9',
      mensaje_id: 'c2',
      texto: 'Sí, sigue disponible.',
      enviado_por: 'admin@nave5.test',
      created_at: '2026-10-03T09:00:00Z'
    };
    responderMensaje.mockResolvedValue({ data: nueva, error: null, status: 201 });
    const { user, showToast } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Luis' }));

    await user.type(campoRespuesta('luis@example.com'), 'Sí, sigue disponible.');
    await user.click(screen.getByRole('button', { name: 'Enviar respuesta' }));

    expect(responderMensaje).toHaveBeenCalledWith('c2', 'Sí, sigue disponible.');
    expect(showToast).toHaveBeenCalledWith('Respuesta enviada', 'success');
    const dialogo = within(screen.getByRole('dialog', { name: 'Mensaje de Luis' }));
    expect(within(dialogo.getByRole('region', { name: 'Respuestas enviadas' })).getByText('Sí, sigue disponible.')).toBeInTheDocument();
    expect(dialogo.getByText('Respondido', { selector: 'dd' })).toBeInTheDocument();
    expect(dialogo.queryByRole('button', { name: 'Marcar como leído' })).not.toBeInTheDocument();
    expect(campoRespuesta('luis@example.com')).toHaveValue('');

    await user.click(dialogo.getByRole('button', { name: 'Volver a la lista' }));
    expect(estadoDeFila(filasTabla()[0])).toHaveTextContent('Respondido');
    expect(screen.getByText('3 mensajes · 0 sin leer')).toBeInTheDocument();
    expect(barraLateral().getByRole('button', { name: 'Mensajes' }).querySelector('.sidebar-badge')).toBeNull();
  });

  it('si falla, enseña el motivo del servidor, conserva el texto y deja reintentar', async () => {
    responderMensaje.mockResolvedValue({
      data: null,
      error: 'No se pudo enviar el email. La respuesta no se ha guardado: inténtalo de nuevo.',
      status: 502
    });
    const { user, showToast } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Luis' }));
    await user.type(campoRespuesta('luis@example.com'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar respuesta' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudo enviar el email. La respuesta no se ha guardado: inténtalo de nuevo.'
    );
    expect(campoRespuesta('luis@example.com')).toHaveValue('Hola');
    expect(screen.getByRole('button', { name: 'Enviar respuesta' })).toBeEnabled();
    expect(showToast).not.toHaveBeenCalledWith('Respuesta enviada', 'success');
    expect(screen.queryByRole('region', { name: 'Respuestas enviadas' })).not.toBeInTheDocument();
  });

  it('mientras se envía, el botón dice «Enviando…», todo se bloquea y un segundo envío no sale', async () => {
    let terminar;
    responderMensaje.mockReturnValue(new Promise((resolver) => (terminar = resolver)));
    const { user } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Luis' }));
    await user.type(campoRespuesta('luis@example.com'), 'Hola');
    await user.click(screen.getByRole('button', { name: 'Enviar respuesta' }));

    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled();
    expect(campoRespuesta('luis@example.com')).toBeDisabled();
    // Un Intro en el formulario mientras tanto no manda otra.
    screen.getByRole('button', { name: 'Enviando…' }).form.requestSubmit();
    expect(responderMensaje).toHaveBeenCalledTimes(1);

    terminar({ data: { ...RESPUESTA_ANTIGUA, id: 'r9', mensaje_id: 'c2', texto: 'Hola' }, error: null, status: 201 });
    expect(await screen.findByRole('button', { name: 'Enviar respuesta' })).toBeInTheDocument();
  });

  it('al pasar a otro mensaje, la caja empieza vacía', async () => {
    const { user } = await abrirMensajes();
    await user.click(screen.getByRole('button', { name: 'Luis' }));
    await user.type(campoRespuesta('luis@example.com'), 'Borrador');
    await user.click(screen.getByRole('button', { name: 'Volver a la lista' }));
    await user.click(screen.getByRole('button', { name: 'Ana' }));
    expect(campoRespuesta('ana@example.com')).toHaveValue('');
  });
});
