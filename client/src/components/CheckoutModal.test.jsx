import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CheckoutModal from './CheckoutModal';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { crearSesionPago } from '../services/api';

// crearSesionPago llama a fetch contra la API real -- se mockea, igual que Stripe/Resend/
// Supabase en el servidor.
vi.mock('../services/api', () => ({
  crearSesionPago: vi.fn()
}));

// CAMBIADO A PROPÓSITO (fase C, 2 oct 2026): la línea lleva su precio, como cualquier línea real.
// Sin precio (precios ocultos), el modal ya no deja pagar (C4; ver el test de abajo).
const itemBase = (extra = {}) => ({
  id: 'silla-compra',
  productId: 'silla',
  nombre: 'Silla de roble',
  modalidad: 'compra',
  precio: 90,
  cantidad: 1,
  ...extra
});

const renderCheckout = ({
  isOpen = true,
  onClose = vi.fn(),
  cartItems = [itemBase()],
  cartTotal = 90,
  validateCart = vi.fn().mockResolvedValue(true)
} = {}) => {
  const utils = render(
    <CartContext.Provider value={{ cartItems, cartTotal, validateCart }}>
      <CheckoutModal isOpen={isOpen} onClose={onClose} />
    </CartContext.Provider>
  );
  return { ...utils, onClose, validateCart };
};

// Cada etiqueta va unida a su campo con htmlFor/id (H53), así que el campo se busca por su etiqueta.
// Antes no lo estaban, y "Ciudad"/"Provincia" comparten placeholder ("Ej. Barcelona").
const campoPor = (texto) => screen.getByLabelText(texto);
const ETIQUETAS = [
  'Nombre y Apellidos',
  'Teléfono de Contacto',
  'Correo Electrónico',
  'Dirección de Envío (Calle, número, piso, puerta)',
  'Ciudad',
  'Código Postal',
  'Provincia',
  'Notas de Entrega / Alquiler (Opcional)'
];

// Rellena el formulario de datos de entrega con valores válidos, para dejar el botón de
// pago habilitado sin repetir esto en cada test que necesite llegar hasta ahí.
const rellenarFormularioValido = async (user) => {
  await user.type(campoPor('Nombre y Apellidos'), 'Ana Martínez');
  await user.type(campoPor('Teléfono de Contacto'), '600123456');
  await user.type(campoPor('Correo Electrónico'), 'ana@example.com');
  await user.type(campoPor('Dirección de Envío (Calle, número, piso, puerta)'), 'Calle Mayor 15');
  await user.type(campoPor('Ciudad'), 'Barcelona');
  await user.type(campoPor('Código Postal'), '08001');
  await user.type(campoPor('Provincia'), 'Barcelona');
};

beforeEach(() => {
  crearSesionPago.mockReset();
});

describe('CheckoutModal — apertura', () => {
  it('con isOpen=false, no renderiza nada ni valida la cesta', () => {
    const { validateCart, container } = renderCheckout({ isOpen: false });
    expect(container).toBeEmptyDOMElement();
    expect(validateCart).not.toHaveBeenCalled();
  });

  it('con isOpen=true, valida la cesta al abrir', () => {
    const { validateCart } = renderCheckout({ isOpen: true });
    expect(validateCart).toHaveBeenCalledTimes(1);
  });

  it('con la cesta vacía, el botón de pago lo indica y está deshabilitado', () => {
    renderCheckout({ cartItems: [], cartTotal: 0 });
    const boton = screen.getByRole('button', { name: 'Tu cesta está vacía' });
    expect(boton).toBeDisabled();
  });
});

describe('CheckoutModal — validación del formulario', () => {
  it('con el formulario vacío, el botón de pago está deshabilitado', () => {
    renderCheckout();
    expect(screen.getByRole('button', { name: /Pagar 90.00 €/ })).toBeDisabled();
  });

  it('un correo con formato inválido muestra un error al perder el foco', async () => {
    const user = userEvent.setup();
    renderCheckout();

    const campoEmail = campoPor('Correo Electrónico');
    await user.type(campoEmail, 'no-es-un-correo');
    await user.tab();

    expect(screen.getByText('El formato de correo no es válido.')).toBeInTheDocument();
  });

  it('el teléfono solo acepta dígitos, y exige 9 empezando por 6/7/8/9', async () => {
    const user = userEvent.setup();
    renderCheckout();

    const campoTelefono = campoPor('Teléfono de Contacto');
    await user.type(campoTelefono, 'abc123');
    expect(campoTelefono).toHaveValue('123');

    await user.type(campoTelefono, '45');
    await user.tab();
    expect(screen.getByText('Debe tener 9 dígitos.')).toBeInTheDocument();
  });

  it('el código postal exige exactamente 5 dígitos', async () => {
    const user = userEvent.setup();
    renderCheckout();

    await user.type(campoPor('Código Postal'), '080');
    await user.tab();

    expect(screen.getByText('Debe tener 5 dígitos.')).toBeInTheDocument();
  });

  it('con todos los campos válidos, el botón de pago se habilita', async () => {
    const user = userEvent.setup();
    renderCheckout();

    await rellenarFormularioValido(user);

    expect(screen.getByRole('button', { name: /Pagar 90.00 €/ })).not.toBeDisabled();
  });
});

describe('CheckoutModal — pestañas de pago', () => {
  it('Apple Pay y Bizum avisan de que aún no están disponibles', async () => {
    const user = userEvent.setup();
    renderCheckout();

    await user.click(screen.getByRole('button', { name: 'Apple Pay' }));
    expect(screen.getByText(/Apple Pay estará disponible/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Bizum' }));
    expect(screen.getByText(/Bizum estará disponible/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tarjeta' }));
    expect(screen.getByRole('button', { name: /Pagar/ })).toBeInTheDocument();
  });
});

describe('CheckoutModal — pago con tarjeta', () => {
  it('si la cesta ya no es válida al pagar, avisa y no llama a crearSesionPago', async () => {
    const user = userEvent.setup();
    const validateCart = vi.fn().mockResolvedValue(true);
    renderCheckout({ validateCart }); // la llamada al abrir el modal usa el "true" por defecto

    await rellenarFormularioValido(user);
    validateCart.mockResolvedValueOnce(false); // la siguiente llamada será la del clic en "Pagar"
    await user.click(screen.getByRole('button', { name: /Pagar/ }));

    expect(screen.getByText(/hemos quitado automáticamente/)).toBeInTheDocument();
    expect(crearSesionPago).not.toHaveBeenCalled();
  });

  it('con cesta válida, llama a crearSesionPago y redirige a la URL de Stripe recibida', async () => {
    // jsdom no implementa navegación de verdad (loguea "Not implemented: navigation" y no
    // actualiza location.href), así que se sustituye por un objeto plano y escribible.
    const locationOriginal = window.location;
    delete window.location;
    window.location = { href: '' };

    const user = userEvent.setup();
    crearSesionPago.mockResolvedValue({ url: 'https://checkout.stripe.com/pay/abc' });
    renderCheckout({ cartItems: [itemBase()], cartTotal: 90 });

    await rellenarFormularioValido(user);
    await user.click(screen.getByRole('button', { name: /Pagar/ }));

    expect(crearSesionPago).toHaveBeenCalledWith({
      items: [{ productId: 'silla', modalidad: 'compra', cantidad: 1 }],
      clienteInfo: expect.objectContaining({
        nombre: 'Ana Martínez',
        email: 'ana@example.com',
        telefono: '600123456',
        direccion: 'Calle Mayor 15, 08001 Barcelona (Barcelona)'
      })
    });
    expect(window.location.href).toBe('https://checkout.stripe.com/pay/abc');

    window.location = locationOriginal;
  });

  it('si el servidor rechaza el pago, muestra el motivo y vuelve a validar la cesta', async () => {
    const user = userEvent.setup();
    const validateCart = vi.fn().mockResolvedValue(true);
    crearSesionPago.mockResolvedValue({ error: 'Esa pieza ya no está disponible.' });
    renderCheckout({ validateCart, cartItems: [itemBase()], cartTotal: 90 });
    validateCart.mockClear();

    await rellenarFormularioValido(user);
    await user.click(screen.getByRole('button', { name: /Pagar/ }));

    expect(await screen.findByText('Esa pieza ya no está disponible.')).toBeInTheDocument();
    // 1 al pulsar "Pagar" (cesta ok) + 1 al volver a comprobarla tras el rechazo del servidor
    expect(validateCart).toHaveBeenCalledTimes(2);
  });
});

// Fase C (C4): por si se llega a pagar con una línea sin precio (precios ocultos).
describe('CheckoutModal — líneas sin precio (fase C)', () => {
  it('no llama a crearSesionPago y explica por qué', async () => {
    const user = userEvent.setup();
    renderCheckout({ cartItems: [itemBase({ precio: null })], cartTotal: 0 });

    await rellenarFormularioValido(user);
    await user.click(screen.getByRole('button', { name: /Pagar/ }));

    expect(screen.getByText('Hay piezas sin precio en tu cesta. Quítalas para pagar, o pregúntanos por ellas en la página de contacto.')).toBeInTheDocument();
    expect(crearSesionPago).not.toHaveBeenCalled();
  });
});

// H55: se anuncia como diálogo modal con su título, el foco entra al abrir y Escape lo cierra (el foco atrapado
// y la vuelta del foco están en utils/useDialogoModal.test.jsx y en el E2E e2e/cesta.spec.js).
describe('CheckoutModal — accesibilidad (H55)', () => {
  it('es un diálogo modal llamado "Finalizar Pago"', () => {
    renderCheckout();
    expect(screen.getByRole('dialog', { name: 'Finalizar Pago' })).toHaveAttribute('aria-modal', 'true');
  });

  it('al abrir, el foco está en "Cerrar", el primer botón del diálogo', () => {
    renderCheckout();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus();
  });

  it('Escape lo cierra', async () => {
    const user = userEvent.setup();
    const { onClose } = renderCheckout();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

// H6/H18: con sesión y el email verificado, la compra usa el email de la cuenta, sin poder cambiarlo.
describe('CheckoutModal — etiquetas unidas a sus campos (H53)', () => {
  it('las 8 etiquetas nombran cada una un campo distinto', () => {
    renderCheckout();
    const campos = ETIQUETAS.map((texto) => screen.getByLabelText(texto));
    expect(new Set(campos).size).toBe(ETIQUETAS.length);
    expect(screen.getByLabelText('Ciudad')).not.toBe(screen.getByLabelText('Provincia'));
  });

  it('pulsar la etiqueta lleva el foco al campo', async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.click(screen.getByText('Código Postal'));
    expect(screen.getByLabelText('Código Postal')).toHaveFocus();
  });

  it('con dos modales en la página, los id no se repiten', () => {
    renderCheckout();
    renderCheckout();
    const ids = [...document.querySelectorAll('.form-group input, .form-group textarea')].map((c) => c.id);
    expect(ids).toHaveLength(ETIQUETAS.length * 2);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('CheckoutModal — email de la cuenta (H18)', () => {
  const conSesion = (user) =>
    render(
      <AuthContext.Provider value={{ user }}>
        <CartContext.Provider
          value={{ cartItems: [itemBase()], cartTotal: 90, validateCart: vi.fn().mockResolvedValue(true) }}
        >
          <CheckoutModal isOpen={true} onClose={vi.fn()} />
        </CartContext.Provider>
      </AuthContext.Provider>
    );

  const rellenarSinEmail = async (user) => {
    await user.type(campoPor('Nombre y Apellidos'), 'Ana Martínez');
    await user.type(campoPor('Teléfono de Contacto'), '600123456');
    await user.type(campoPor('Dirección de Envío (Calle, número, piso, puerta)'), 'Calle Mayor 15');
    await user.type(campoPor('Ciudad'), 'Barcelona');
    await user.type(campoPor('Código Postal'), '08001');
    await user.type(campoPor('Provincia'), 'Barcelona');
  };

  it('con el email verificado, el campo trae el de la cuenta, no se puede cambiar y el pago lo usa', async () => {
    const user = userEvent.setup();
    crearSesionPago.mockResolvedValue({ error: 'para no redirigir' });
    conSesion({ nombre: 'Ana', email: 'ana@cuenta.es', email_verificado: true });

    const campo = campoPor('Correo Electrónico');
    expect(campo).toHaveValue('ana@cuenta.es');
    expect(campo).toHaveAttribute('readonly');
    expect(screen.getByText(/Es el email de tu cuenta/)).toBeInTheDocument();

    await user.type(campo, 'otra@cosa.es');
    expect(campo).toHaveValue('ana@cuenta.es');

    await rellenarSinEmail(user);
    await user.click(screen.getByRole('button', { name: /Pagar/ }));
    expect(crearSesionPago).toHaveBeenCalledWith(
      expect.objectContaining({
        clienteInfo: expect.objectContaining({ email: 'ana@cuenta.es' })
      })
    );
  });

  it('con sesión pero sin verificar, el email se escribe a mano como en una compra de invitado', async () => {
    const user = userEvent.setup();
    conSesion({ nombre: 'Ana', email: 'ana@cuenta.es', email_verificado: false });

    const campo = campoPor('Correo Electrónico');
    expect(campo).toHaveValue('');
    expect(campo).not.toHaveAttribute('readonly');
    await user.type(campo, 'otra@cosa.es');
    expect(campo).toHaveValue('otra@cosa.es');
  });
});
