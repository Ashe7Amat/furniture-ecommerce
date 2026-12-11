import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Profile from './Profile';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { getMuebles, updateProfile, getMisPedidos, reenviarVerificacion } from '../services/api';
// Reservas por fechas (al final del archivo)
import { afterEach } from 'vitest';
import { getMisReservas } from '../services/api';

vi.mock('../services/api');

const ANA = { id: 'u1', nombre: 'Ana', email: 'ana@correo.es', email_verificado: true };

const abrir = ({ user = ANA, favorites = [], ruta = '/cuenta' } = {}) => {
  const login = vi.fn();
  const showToast = vi.fn();
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <AuthContext.Provider value={{ user, login }}>
        <ToastContext.Provider value={{ showToast }}>
          <FavoritesContext.Provider value={{ favorites }}>
            <Profile />
          </FavoritesContext.Provider>
        </ToastContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
  return { login, showToast };
};

// CAMBIADO A PROPÓSITO (6 oct 2026, H47): las etiquetas ya están asociadas a sus campos (se prueba más abajo).
// Los tests de antes siguen buscando el nombre y el email por su valor, y las contraseñas por su
// placeholder: funciona igual, y no hace falta tocarlos.
const cambiar = (campo, valor) => fireEvent.change(campo, { target: { value: valor } });
const passwordActual = () => screen.getByPlaceholderText('Introduce tu contraseña para autorizar');
const nuevaPassword = () => screen.getByPlaceholderText('Mínimo 6 caracteres');
const confirmar = () => screen.getByPlaceholderText('Repite la nueva contraseña');
const guardar = () =>
  act(async () => {
    fireEvent.submit(screen.getByRole('button', { name: /GUARDAR CAMBIOS|Guardando/ }).closest('form'));
  });

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('Profile — sin sesión', () => {
  it('pide iniciar sesión', () => {
    abrir({ user: null });
    expect(screen.getByText('Debes iniciar sesión para ver tu perfil.')).toBeInTheDocument();
  });
});

describe('Profile — accesibilidad (H47)', () => {
  it('cada campo del formulario tiene su etiqueta asociada: un lector de pantalla los anuncia con nombre', () => {
    abrir();

    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana');
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('ana@correo.es');
    expect(screen.getByLabelText(/^Contraseña actual/)).toBe(passwordActual());
    expect(screen.getByLabelText(/^Nueva contraseña/)).toBe(nuevaPassword());
    expect(screen.getByLabelText('Confirmar nueva contraseña')).toBe(confirmar());
  });

  it('los id de los campos son únicos', () => {
    abrir();
    const ids = [...document.querySelectorAll('.profile-form-minimal input')].map((i) => i.id);

    expect(ids).toHaveLength(5);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(5);
  });

  it('la página no pone su propio <main>: el único es el de App, y dos en la misma página no valen', () => {
    abrir();

    expect(document.querySelector('main')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Mi Cuenta' })).toBeInTheDocument();
  });
});

describe('Profile — mis datos', () => {
  it('saluda y trae el nombre y el email de la cuenta', () => {
    abrir();
    expect(screen.getByText('Ana', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Ana')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ana@correo.es')).toBeInTheDocument();
  });

  it('cambiar solo el nombre no pide la contraseña, y guarda la sesión que devuelve el servidor', async () => {
    const respuesta = { user: { ...ANA, nombre: 'Ana María' }, token: 'access-nuevo' };
    updateProfile.mockResolvedValue(respuesta);
    const { login, showToast } = abrir();
    cambiar(screen.getByDisplayValue('Ana'), 'Ana María');

    await guardar();

    expect(updateProfile).toHaveBeenCalledWith({
      emailActual: 'ana@correo.es',
      nuevoNombre: 'Ana María',
      nuevoEmail: 'ana@correo.es',
      passwordActual: undefined,
      nuevaPassword: undefined,
    });
    // Sin refreshToken en la respuesta (solo cambió el nombre): login() conserva el que había.
    expect(login).toHaveBeenCalledWith(respuesta.user, 'access-nuevo', undefined);
    expect(showToast).toHaveBeenCalledWith('¡Perfil actualizado con éxito!', 'success');
  });

  it('cambiar el email sin la contraseña actual avisa y no manda nada', async () => {
    const { showToast } = abrir();
    cambiar(screen.getByDisplayValue('ana@correo.es'), 'ana@nuevo.es');

    await guardar();

    expect(showToast).toHaveBeenCalledWith(
      'Debes ingresar tu contraseña actual para autorizar cambios en tu correo o contraseña.',
      'error'
    );
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('si la nueva contraseña y su confirmación no coinciden, avisa y no manda nada', async () => {
    const { showToast } = abrir();
    cambiar(passwordActual(), 'actual');
    cambiar(nuevaPassword(), 'nueva-1');
    cambiar(confirmar(), 'nueva-2');

    await guardar();

    expect(showToast).toHaveBeenCalledWith('Las nuevas contraseñas no coinciden.', 'error');
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('cambiar la contraseña manda la actual y la nueva, guarda el refresh token nuevo (H21) y vacía los campos', async () => {
    const respuesta = { user: ANA, token: 'access-nuevo', refreshToken: 'refresh-nuevo' };
    updateProfile.mockResolvedValue(respuesta);
    const { login } = abrir();
    cambiar(passwordActual(), 'actual');
    cambiar(nuevaPassword(), 'nueva-segura');
    cambiar(confirmar(), 'nueva-segura');

    await guardar();

    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ passwordActual: 'actual', nuevaPassword: 'nueva-segura' }));
    expect(login).toHaveBeenCalledWith(ANA, 'access-nuevo', 'refresh-nuevo');
    expect([passwordActual(), nuevaPassword(), confirmar()].map((c) => c.value)).toEqual(['', '', '']);
  });

  it('si el servidor lo rechaza, avisa con su motivo y no toca la sesión', async () => {
    updateProfile.mockResolvedValue({ error: 'La contraseña actual es incorrecta.' });
    const { login, showToast } = abrir();
    cambiar(passwordActual(), 'mala');
    cambiar(nuevaPassword(), 'nueva');
    cambiar(confirmar(), 'nueva');

    await guardar();

    expect(showToast).toHaveBeenCalledWith('La contraseña actual es incorrecta.', 'error');
    expect(login).not.toHaveBeenCalled();
    expect(passwordActual()).toHaveValue('mala');
  });

  it('si la petición lanza, avisa de un error de conexión', async () => {
    updateProfile.mockRejectedValue(new Error('sin red'));
    const { showToast } = abrir();
    cambiar(screen.getByDisplayValue('Ana'), 'Ana María');

    await guardar();

    expect(showToast).toHaveBeenCalledWith('Error de conexión con el servidor', 'error');
    expect(screen.getByRole('button', { name: 'GUARDAR CAMBIOS' })).toBeEnabled();
  });

  it('mientras guarda, el botón dice "Guardando..." y está desactivado', async () => {
    let terminar;
    updateProfile.mockReturnValue(new Promise((resolve) => (terminar = resolve)));
    abrir();

    await guardar();

    expect(screen.getByRole('button', { name: 'Guardando...' })).toBeDisabled();
    await act(async () => terminar({ user: ANA, token: 't' }));
    expect(screen.getByRole('button', { name: 'GUARDAR CAMBIOS' })).toBeEnabled();
  });
});

describe('Profile — historial de pedidos', () => {
  it('con ?tab=pedidos abre directamente el historial, y mientras carga lo dice', () => {
    getMisPedidos.mockReturnValue(new Promise(() => {}));
    abrir({ ruta: '/cuenta?tab=pedidos' });

    expect(screen.getByRole('heading', { name: 'Historial de Compras' })).toBeInTheDocument();
    expect(screen.getByText('Cargando tus pedidos...')).toBeInTheDocument();
  });

  it('enseña cada pedido: referencia, estado, fecha, líneas y total', async () => {
    getMisPedidos.mockResolvedValue([
      {
        id: 'abcdef12-3456-7890',
        estado: 'enviado',
        created_at: '2026-09-20T10:00:00Z',
        total: 128,
        items: [
          { nombre: 'Silla Tolix', precio: 120, cantidad: 1, modalidad: 'compra' },
          { nombre: 'Mesa de roble', precio: 8, modalidad: 'alquiler' },
        ],
      },
    ]);
    abrir({ ruta: '/cuenta?tab=pedidos' });

    const pedido = (await screen.findByText('#ABCDEF12')).closest('.order-mock-item');
    const p = within(pedido);
    expect(p.getByText('Enviado')).toHaveClass('badge-info');
    expect(p.getByText('Realizado el: 20 de septiembre de 2026')).toBeInTheDocument();
    expect(p.getByText('Silla Tolix')).toBeInTheDocument();
    expect(p.getByText('Mesa de roble (alquiler/día)')).toBeInTheDocument();
    expect(p.getByText('1 x 8 €')).toBeInTheDocument(); // sin cantidad cuenta como 1
    expect(p.getByText('Total: 128 €')).toBeInTheDocument();
  });

  it('un pedido sin estado, sin fecha y sin líneas no rompe la página', async () => {
    getMisPedidos.mockResolvedValue([{ id: '00000000-aaaa', total: 0, items: null }]);
    abrir({ ruta: '/cuenta?tab=pedidos' });

    const pedido = (await screen.findByText('#00000000')).closest('.order-mock-item');
    expect(within(pedido).getByText('Procesando')).toHaveClass('badge-warning');
    expect(within(pedido).getByText('Realizado el: —')).toBeInTheDocument();
    expect(pedido.querySelector('.order-items-list')).toBeNull();
  });

  it('sin pedidos (o si la carga falla, contrato C de H12) dice que todavía no hay compras con ese correo', async () => {
    getMisPedidos.mockResolvedValue({ error: 'algo raro' }); // lo que no es una lista cuenta como vacía
    abrir({ ruta: '/cuenta?tab=pedidos' });

    expect(await screen.findByText(/Todavía no has hecho ninguna compra\. Cuando compres algo con este correo \(ana@correo\.es\)/)).toBeInTheDocument();
  });

  it('sin pedidos, también un enlace a "Explorar catálogo"; mientras carga, no (H40)', async () => {
    let responder;
    getMisPedidos.mockReturnValue(new Promise((r) => { responder = r; }));
    abrir({ ruta: '/cuenta?tab=pedidos' });

    expect(screen.getByText('Cargando tus pedidos...')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Explorar catálogo' })).not.toBeInTheDocument();

    await act(async () => responder([]));
    const enlace = screen.getByRole('link', { name: 'Explorar catálogo' });
    expect(enlace).toHaveAttribute('href', '/catalogo');
    expect(enlace.closest('.empty-tab')).toHaveClass('empty-tab--pedidos');
  });

  it('cada pedido ofrece un botón "Imprimir justificante" que abre la vista imprimible del pedido', async () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    const print = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus: vi.fn(), print });

    getMisPedidos.mockResolvedValue([
      {
        id: 'abcdef12-3456-7890',
        estado: 'entregado',
        created_at: '2026-09-20T10:00:00Z',
        total: 120,
        items: [{ nombre: 'Silla Tolix', precio: 120, cantidad: 1 }]
      }
    ]);
    abrir({ ruta: '/cuenta?tab=pedidos' });

    const btnJustificante = await screen.findByRole('button', { name: 'Imprimir justificante' });
    fireEvent.click(btnJustificante);

    expect(doc.write).toHaveBeenCalledTimes(1);
    expect(doc.write.mock.calls[0][0]).toContain('#ABCDEF12');
    expect(doc.write.mock.calls[0][0]).toContain('Silla Tolix');
    expect(print).toHaveBeenCalled();
  });

  it('se llega también desde el menú lateral', async () => {
    getMisPedidos.mockResolvedValue([]);
    abrir();

    fireEvent.click(screen.getByRole('button', { name: 'Historial de Pedidos' }));

    expect(await screen.findByText(/Todavía no has hecho ninguna compra/)).toBeInTheDocument();
    expect(getMisPedidos).toHaveBeenCalledTimes(1);
  });
});

describe('Profile — verificación del email (H18)', () => {
  const SIN_VERIFICAR = { ...ANA, email_verificado: false };

  it('sin verificar, pide arriba confirmar el email, con el botón "Enviar enlace"', () => {
    abrir({ user: SIN_VERIFICAR });

    const aviso = screen.getByRole('status');
    expect(aviso).toHaveTextContent(
      'Confirma tu email, ana@correo.es, para ver tus pedidos. Si no tienes el correo con el enlace, te mandamos uno nuevo.'
    );
    // Las cuentas de antes de H18 nunca recibieron el correo: el aviso no dice que se mandó.
    expect(aviso).not.toHaveTextContent('Te hemos enviado');
    expect(within(aviso).getByRole('button', { name: 'Enviar enlace' })).toBeInTheDocument();
  });

  it('una sesión de antes de H18 (sin el campo) cuenta como sin verificar', () => {
    const deAntes = { ...ANA };
    delete deAntes.email_verificado;
    abrir({ user: deAntes });
    expect(screen.getByRole('status')).toHaveTextContent('Confirma tu email');
  });

  it('verificada y sin cambios pendientes, no hay aviso', () => {
    abrir();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('"Enviar enlace" pide el correo y lo confirma con un aviso; si falla, enseña el motivo', async () => {
    reenviarVerificacion.mockResolvedValueOnce({ success: true });
    const { showToast } = abrir({ user: SIN_VERIFICAR });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
    });
    expect(reenviarVerificacion).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith('Te hemos enviado el correo.', 'success');

    reenviarVerificacion.mockResolvedValueOnce({ error: 'Ya te hemos enviado varios correos.' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
    });
    expect(showToast).toHaveBeenLastCalledWith('Ya te hemos enviado varios correos.', 'error');
  });

  it('sin verificar, el historial enseña el aviso en vez de la lista y no pide los pedidos', () => {
    abrir({ user: SIN_VERIFICAR, ruta: '/cuenta?tab=pedidos' });

    expect(screen.getByText('Confirma tu email para ver tus pedidos.')).toBeInTheDocument();
    expect(getMisPedidos).not.toHaveBeenCalled();
  });

  it('si el servidor dice que no está verificada (403), también enseña el aviso', async () => {
    getMisPedidos.mockResolvedValue({ sinVerificar: true });
    abrir({ ruta: '/cuenta?tab=pedidos' });

    expect(await screen.findByText('Confirma tu email para ver tus pedidos.')).toBeInTheDocument();
  });

  it('con un cambio de email pendiente, dice a dónde se mandó el enlace y que la cuenta sigue con el actual', () => {
    abrir({ user: { ...ANA, email_pendiente: 'ana.nueva@correo.es' } });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Te hemos enviado un enlace a ana.nueva@correo.es. Hasta que lo confirmes, tu cuenta sigue con ana@correo.es.'
    );
  });

  it('"Enviar otro" vuelve a mandar el enlace al email nuevo y lo confirma con un aviso', async () => {
    reenviarVerificacion.mockResolvedValueOnce({ success: true });
    const { showToast } = abrir({ user: { ...ANA, email_pendiente: 'ana.nueva@correo.es' } });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Enviar otro' }));
    });

    expect(reenviarVerificacion).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith('Te hemos enviado otro correo.', 'success');
  });

  it('al pedir el cambio de email, enseña el mensaje del servidor y el campo vuelve al email actual', async () => {
    const respuesta = {
      user: { ...ANA, email_pendiente: 'ana.nueva@correo.es' },
      token: 'access-nuevo',
      message: 'Te hemos enviado un enlace a ana.nueva@correo.es. Hasta que lo confirmes, tu cuenta sigue con ana@correo.es.'
    };
    updateProfile.mockResolvedValue(respuesta);
    const { login, showToast } = abrir();
    cambiar(screen.getByLabelText('Correo electrónico'), 'ana.nueva@correo.es');
    cambiar(passwordActual(), 'la-de-siempre');

    await guardar();

    expect(login).toHaveBeenCalledWith(respuesta.user, 'access-nuevo', undefined);
    expect(showToast).toHaveBeenCalledWith(respuesta.message, 'success');
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('ana@correo.es');
  });
});

describe('Profile — favoritos', () => {
  it('sin favoritos lo dice (y no hace falta pedir el catálogo para enseñarlo)', () => {
    getMuebles.mockResolvedValue([]);
    abrir({ ruta: '/cuenta?tab=favoritos' });

    expect(screen.getByText('Aún no has guardado ningún mueble en tus favoritos.')).toBeInTheDocument();
  });

  it('sin favoritos, un panel con corazón y "Explorar catálogo" (H40)', () => {
    getMuebles.mockResolvedValue([]);
    abrir({ ruta: '/cuenta?tab=favoritos' });

    const enlace = screen.getByRole('link', { name: 'Explorar catálogo' });
    expect(enlace).toHaveAttribute('href', '/catalogo');
    expect(enlace.closest('.empty-tab')).toHaveClass('empty-tab--favoritos');
  });

  it('enseña solo los muebles favoritos, con su precio de venta, de alquiler o "Consultar precio"', async () => {
    getMuebles.mockResolvedValue([
      { id: 'm1', nombre: 'Silla Tolix', precio_venta: 120, imagenes: ['https://img.test/silla.jpg'] },
      { id: 'm2', nombre: 'Mesa de roble', precio_alquiler_dia: 8, imagenes: [] },
      { id: 'm3', nombre: 'Lámpara', imagenes: [] },
      { id: 'm4', nombre: 'No es favorito', precio_venta: 1 },
    ]);
    abrir({ ruta: '/cuenta?tab=favoritos', favorites: ['m1', 'm2', 'm3'] });

    const silla = (await screen.findByRole('heading', { name: 'Silla Tolix' })).closest('a');
    expect(silla).toHaveAttribute('href', '/mueble/silla-tolix-m1');
    expect(within(silla).getByText('120 €')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: 'Mesa de roble' }).closest('a')).getByText('8 €/día')).toBeInTheDocument();
    // CAMBIADO A PROPÓSITO (fase C, 2 oct 2026): el texto unificado es "Consultar precio" (antes, "Consultar").
    expect(within(screen.getByRole('heading', { name: 'Lámpara' }).closest('a')).getByText('Consultar precio')).toBeInTheDocument();
    expect(screen.queryByText('No es favorito')).not.toBeInTheDocument();
  });

  it('se llega también desde el menú lateral, que cuenta los favoritos', async () => {
    getMuebles.mockResolvedValue([]);
    abrir({ favorites: ['m1', 'm2'] });

    fireEvent.click(screen.getByRole('button', { name: 'Mis Favoritos (2)' }));

    expect(screen.getByRole('heading', { name: 'Tus Piezas Favoritas' })).toBeInTheDocument();
    await act(async () => {});
    expect(getMuebles).toHaveBeenCalled();
  });

  it('con favoritos cargados, ofrece "Consultar por mi selección" e "Imprimir / Guardar PDF"', async () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus: vi.fn(), print: vi.fn() });

    getMuebles.mockResolvedValue([
      { id: 'm1', nombre: 'Silla Tolix', referencia: 'NAV-SIL-001', precio_venta: 120, imagenes: [] }
    ]);
    abrir({ ruta: '/cuenta?tab=favoritos', favorites: ['m1'] });

    const enlaceLote = await screen.findByRole('link', { name: 'Consultar por mi selección' });
    expect(enlaceLote).toHaveAttribute('href', expect.stringMatching(/^\/contacto\?seleccion=/));
    expect(decodeURIComponent(enlaceLote.getAttribute('href'))).toContain('Silla Tolix');

    fireEvent.click(screen.getByRole('button', { name: 'Imprimir / Guardar PDF' }));
    expect(doc.write).toHaveBeenCalled();
  });

  it('permite copiar el enlace compartible de la selección y abrir el modal de presupuesto de rodaje', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText }
    });

    getMuebles.mockResolvedValue([
      {
        id: 'm1',
        nombre: 'Silla Tolix',
        referencia: 'NAV-SIL-001',
        precio_alquiler_dia: 12,
        imagenes: []
      },
      {
        id: 'm2',
        nombre: 'Mesa roble',
        referencia: 'NAV-MES-002',
        precio_alquiler_dia: 30,
        imagenes: []
      }
    ]);
    const { showToast } = abrir({ ruta: '/cuenta?tab=favoritos', favorites: ['m1', 'm2'] });

    const btnCopiar = await screen.findByRole('button', { name: 'Copiar enlace de selección' });
    await act(async () => {
      fireEvent.click(btnCopiar);
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/catalogo\?seleccion=m1,m2$/));
    expect(showToast).toHaveBeenCalledWith(
      'Enlace de selección copiado al portapapeles',
      'success'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Presupuesto de rodaje' }));
    expect(screen.getByRole('dialog', { name: 'Presupuesto de rodaje' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Cerrar ventana'));
    expect(screen.queryByRole('dialog', { name: 'Presupuesto de rodaje' })).not.toBeInTheDocument();
  });

  it('avisa con toast warning si falla al copiar el enlace al portapapeles', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }
    });
    getMuebles.mockResolvedValue([
      { id: 'm1', nombre: 'Silla Tolix', precio_venta: 120, imagenes: [] }
    ]);
    const { showToast } = abrir({ ruta: '/cuenta?tab=favoritos', favorites: ['m1'] });

    const btnCopiar = await screen.findByRole('button', { name: 'Copiar enlace de selección' });
    await act(async () => {
      fireEvent.click(btnCopiar);
    });
    expect(showToast).toHaveBeenCalledWith('No se pudo copiar el enlace', 'warning');
  });

  it('permite anotar cada pieza favorita y configurar opciones de dossier (proyecto y ocultar precios)', async () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus: vi.fn(), print: vi.fn() });

    getMuebles.mockResolvedValue([
      { id: 'm1', nombre: 'Silla Tolix', referencia: 'NAV-SIL-001', precio_venta: 120, imagenes: [] }
    ]);
    abrir({ ruta: '/cuenta?tab=favoritos', favorites: ['m1'] });

    const inputNota = await screen.findByLabelText('Nota de proyecto para Silla Tolix');
    fireEvent.change(inputNota, { target: { value: 'Salón escena 2' } });
    expect(inputNota).toHaveValue('Salón escena 2');

    const inputProyecto = screen.getByLabelText('Nombre del proyecto / estudio');
    fireEvent.change(inputProyecto, { target: { value: 'Estudio Sur' } });

    const chkOcultar = screen.getByLabelText('Ocultar precios');
    fireEvent.click(chkOcultar);
    expect(chkOcultar).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Imprimir / Guardar PDF' }));
    const html = doc.write.mock.calls[0][0];
    expect(html).toContain('Proyecto: Estudio Sur');
    expect(html).toContain('<strong>Nota:</strong> Salón escena 2');
    expect(html).not.toContain('120 €');
  });
});

// Reservas por fechas (docs/reservas-diseno.md): la pestaña "Mis Reservas", solo con el interruptor
// VITE_RESERVAS_ACTIVAS encendido. La lista en sí se prueba en components/reservas/MisReservas.test.jsx.
describe('Profile — mis reservas', () => {
  const RESERVA = {
    id: 'r1',
    referencia: 'A1B2C3D4',
    estado: 'confirmada',
    pieza: { id: 'm1', nombre: 'Aparador de roble', imagen: null },
    fecha_inicio: '2026-11-04',
    hora_entrega: '10:00',
    fecha_fin: '2026-11-07',
    hora_recogida: '12:30',
    modo_entrega: 'domicilio',
    modo_devolucion: 'tienda',
    direccion_entrega: 'Calle Mayor 1',
    dias: 4,
    importe_total_centimos: 13000,
    cancelacion_solicitada: false,
    puede_solicitar_cancelacion: true
  };

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('con el interruptor apagado no hay pestaña, y ?tab=reservas no enseña nada ni pide nada', async () => {
    abrir({ ruta: '/cuenta?tab=reservas' });
    await act(async () => {});

    expect(screen.queryByRole('button', { name: 'Mis Reservas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tus Reservas' })).not.toBeInTheDocument();
    expect(getMisReservas).not.toHaveBeenCalled();
  });

  it('con el interruptor encendido, la pestaña va después de las de siempre y enseña las reservas', async () => {
    vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
    getMisReservas.mockResolvedValue({ data: [RESERVA], error: null, status: 200 });
    abrir();

    const pestanas = within(document.querySelector('.profile-tabs-menu')).getAllByRole('button');
    expect(pestanas.map((b) => b.textContent)).toEqual([
      'Mis Datos',
      'Mis Favoritos (0)',
      'Historial de Pedidos',
      'Mis Reservas'
    ]);
    expect(getMisReservas).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Mis Reservas' }));

    expect(screen.getByRole('button', { name: 'Mis Reservas' })).toHaveClass('active');
    expect(screen.getByRole('heading', { level: 2, name: 'Tus Reservas' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Aparador de roble' })).toHaveAttribute('href', '/mueble/aparador-de-roble-m1');
    expect(screen.getByText('Reserva A1B2C3D4')).toBeInTheDocument();
    expect(getMisReservas).toHaveBeenCalledTimes(1);
  });

  it('con ?tab=reservas se abre directamente; sin reservas lo dice', async () => {
    vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
    getMisReservas.mockResolvedValue({ data: [], error: null, status: 200 });
    abrir({ ruta: '/cuenta?tab=reservas' });

    expect(screen.getByRole('heading', { name: 'Tus Reservas' })).toBeInTheDocument();
    expect(await screen.findByText('Todavía no tienes reservas.')).toBeInTheDocument();
  });

  it('sin el email confirmado, el aviso en vez de la lista, y no las pide', () => {
    vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
    abrir({ user: { ...ANA, email_verificado: false }, ruta: '/cuenta?tab=reservas' });

    expect(screen.getByText('Confirma tu email para ver tus reservas.')).toBeInTheDocument();
    expect(getMisReservas).not.toHaveBeenCalled();
  });

  it('el aviso de confirmar el email nombra también las reservas, y solo con el interruptor encendido', () => {
    vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
    abrir({ user: { ...ANA, email_verificado: false } });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Confirma tu email, ana@correo.es, para ver tus pedidos y tus reservas. Si no tienes el correo con el enlace, te mandamos uno nuevo.'
    );
  });

  // En el móvil las pestañas van en una fila con desplazamiento: la activa tiene que quedar a la vista.
  // jsdom no calcula medidas, así que se fijan a mano las de la fila y las de la pestaña.
  describe('la pestaña activa queda a la vista en la fila del móvil', () => {
    const medir = (menu) => {
      Object.defineProperty(menu, 'scrollWidth', { configurable: true, value: 700 });
      Object.defineProperty(menu, 'clientWidth', { configurable: true, value: 300 });
      menu.getBoundingClientRect = () => ({ left: 10 });
      menu.scrollLeft = 0;
      for (const boton of menu.querySelectorAll('button')) {
        Object.defineProperty(boton, 'offsetWidth', { configurable: true, value: 120 });
        boton.getBoundingClientRect = () => ({ left: boton.textContent === 'Mis Reservas' ? 560 : 10 });
      }
    };

    it('al elegir una pestaña, la fila se desplaza hasta centrarla', async () => {
      vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
      getMisReservas.mockResolvedValue({ data: [], error: null, status: 200 });
      abrir();
      const menu = document.querySelector('.profile-tabs-menu');
      medir(menu);

      fireEvent.click(screen.getByRole('button', { name: 'Mis Reservas' }));

      // posición de la pestaña dentro de la fila (560 - 10 + 0) menos el hueco a cada lado ((300 - 120) / 2)
      expect(menu.scrollLeft).toBe(460);
      await act(async () => {});
    });

    it('si todas las pestañas caben (escritorio), no se mueve nada', async () => {
      vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
      getMisReservas.mockResolvedValue({ data: [], error: null, status: 200 });
      abrir();
      const menu = document.querySelector('.profile-tabs-menu');
      medir(menu);
      Object.defineProperty(menu, 'scrollWidth', { configurable: true, value: 300 });

      fireEvent.click(screen.getByRole('button', { name: 'Mis Reservas' }));

      expect(menu.scrollLeft).toBe(0);
      await act(async () => {});
    });

    it('al entrar con ?tab=reservas la pestaña ya sale centrada, sin tocar nada', async () => {
      vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
      getMisReservas.mockResolvedValue({ data: [], error: null, status: 200 });
      const proto = HTMLElement.prototype;
      Object.defineProperty(proto, 'scrollWidth', { configurable: true, get: () => 700 });
      Object.defineProperty(proto, 'clientWidth', { configurable: true, get: () => 300 });
      Object.defineProperty(proto, 'offsetWidth', { configurable: true, get: () => 120 });
      const rect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () {
        return { left: this.textContent === 'Mis Reservas' && this.tagName === 'BUTTON' ? 560 : 10 };
      };
      try {
        abrir({ ruta: '/cuenta?tab=reservas' });
        await act(async () => {});
        expect(document.querySelector('.profile-tabs-menu').scrollLeft).toBe(460);
      } finally {
        Element.prototype.getBoundingClientRect = rect;
        delete proto.scrollWidth;
        delete proto.clientWidth;
        delete proto.offsetWidth;
      }
    });
  });

  it('las demás pestañas siguen igual con el interruptor encendido', async () => {
    vi.stubEnv('VITE_RESERVAS_ACTIVAS', 'true');
    getMisPedidos.mockResolvedValue([]);
    getMisReservas.mockResolvedValue({ data: [], error: null, status: 200 });
    abrir({ ruta: '/cuenta?tab=reservas' });

    fireEvent.click(screen.getByRole('button', { name: 'Historial de Pedidos' }));

    expect(screen.queryByRole('heading', { name: 'Tus Reservas' })).not.toBeInTheDocument();
    expect(await screen.findByText(/Todavía no has hecho ninguna compra/)).toBeInTheDocument();
  });
});
