// La API simulada de los tests E2E. Intercepta en el navegador todo lo que va a
// http://localhost:5000/api y responde con los datos de aquí, con la misma forma que la API real
// (ver server/src/controllers). Lo que un test no haya previsto responde 404 y queda apuntado en
// `sinSimular`, para que un test pueda comprobar que no se le ha escapado ninguna llamada.
//
// Las fuentes de Google se responden vacías: el contenedor y la CI no tienen por qué llegar a
// fonts.googleapis.com, y un fallo de red ensuciaría la consola que miran los tests.

export const API = 'http://localhost:5000/api';
const FOTO = '/img/sin-imagen.svg';

export const CATEGORIAS = [
  { id: 17, nombre: 'Mobiliario', categoria_padre_id: null, imagen_url: null },
  { id: 18, nombre: 'Decoración y hogar', categoria_padre_id: null, imagen_url: null },
  { id: 20, nombre: 'Sillas y asientos', categoria_padre_id: 17, imagen_url: null },
  { id: 21, nombre: 'Mesas y mobiliario', categoria_padre_id: 17, imagen_url: null },
  { id: 7, nombre: 'Iluminación', categoria_padre_id: 18, imagen_url: null }
];

const mueble = (id, nombre, categoria, referencia, estado = 'disponible', extras = {}) => ({
  id,
  nombre,
  categoria,
  descripcion: `${nombre}, restaurada a mano en el taller.`,
  // Como en producción hoy (MOSTRAR_PRECIOS sin poner): el público no ve precios.
  precio_venta: null,
  precio_alquiler_dia: null,
  imagenes: [FOTO],
  stock: estado === 'vendido' ? 0 : 1,
  material: null,
  epoca: null,
  medidas: null,
  estado,
  referencia,
  ...extras
});

export const MUEBLES = [
  mueble('m1', 'Silla Tolix Verde', 'Sillas y asientos', 'NAV-SIL-001', 'disponible', {
    stock: 4,
    material: 'Acero',
    epoca: 'Años 50',
    medidas: '45 x 45 x 85 cm',
    imagenes: [FOTO, '/img/galeria-rincon.webp']
  }),
  mueble('m2', 'Silla Thonet Curvada', 'Sillas y asientos', 'NAV-SIL-002', 'vendido', {
    stock: 0,
    material: 'Madera de haya',
    epoca: 'Principios s. XX',
    medidas: '42 x 46 x 88 cm'
  }),
  mueble('m3', 'Mesa de Roble Restaurada', 'Mesas y mobiliario', 'NAV-MES-001', 'disponible', {
    stock: 1,
    material: 'Madera de roble',
    epoca: 'Años 70',
    medidas: '180 x 90 x 76 cm',
    imagenes: [FOTO, '/img/galeria-butacas.webp']
  }),
  mueble('m4', 'Lámpara Industrial Plateada', 'Iluminación', 'NAV-ILU-001', 'disponible', {
    stock: 2,
    material: 'Acero',
    epoca: 'Años 60',
    medidas: '35 x 35 x 45 cm'
  }),
  mueble('m5', 'Mesa Auxiliar de Hierro', 'Mesas y mobiliario', 'NAV-MES-002', 'disponible', {
    stock: 1,
    material: 'Hierro',
    epoca: 'Años 60',
    medidas: '50 x 50 x 55 cm'
  })
];

// Catálogo extendido para probar flujos con precios publicados, tarifa diaria de alquiler y pieza alquilada
// sin romper los tests base que asumen precios ocultos (MOSTRAR_PRECIOS apagado).
export const MUEBLES_V2 = [
  { ...MUEBLES[0], precio_venta: 180, precio_alquiler_dia: 25 },
  { ...MUEBLES[1], precio_venta: 220 },
  { ...MUEBLES[2], precio_venta: 650, precio_alquiler_dia: 60 },
  { ...MUEBLES[3], precio_venta: 140, precio_alquiler_dia: 20 },
  { ...MUEBLES[4], estado: 'alquilado', precio_venta: 190, precio_alquiler_dia: 30 }
];

export const ADMIN = { id: 'u-admin', nombre: 'Admin Nave 5', email: 'admin@nave5.test', rol: 'admin', email_verificado: true };
export const CLIENTE = { id: 'u-ana', nombre: 'Ana', email: 'ana@correo.test', rol: 'cliente', email_verificado: true };
// Pedido de ejemplo de la cuenta de CLIENTE, para el justificante imprimible.
export const PEDIDO_CLIENTE = {
  id: 'abcd1234-0000-4000-8000-000000000001',
  created_at: '2026-03-15T10:00:00.000Z',
  estado: 'enviado',
  total: 205,
  direccion_envio: 'Calle Falsa 123, 08001 Barcelona',
  items: [
    { nombre: 'Silla Tolix Verde', cantidad: 1, precio: 180 },
    { nombre: 'Lámpara Industrial Plateada', cantidad: 1, precio: 25, modalidad: 'alquiler' }
  ]
};
export const CONTRASENA = 'contraseña-de-prueba';

const json = (route, cuerpo, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(cuerpo) });

const statsVacias = { totalProductos: 0, disponibles: 0, vendidos: 0, alquilados: 0, valorTotalVenta: '0,00 €' };

// Prepara la API simulada en `page`. `usuarios` son las cuentas que aceptan la contraseña de
// prueba. Devuelve { llamadas, sinSimular } para poder comprobar qué se ha pedido.
export const simularApi = async (page, { usuarios = [ADMIN, CLIENTE], muebles = MUEBLES, pedidos = [] } = {}) => {
  const llamadas = [];
  const sinSimular = [];

  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );

  await page.route(`${API}/**`, async (route) => {
    const peticion = route.request();
    const url = new URL(peticion.url());
    const ruta = url.pathname.replace(/^\/api/, '');
    const metodo = peticion.method();
    llamadas.push(`${metodo} ${ruta}${url.search}`);

    if (metodo === 'GET' && ruta === '/categorias') return json(route, CATEGORIAS);
    // Portada sin ajustes guardados: la misma respuesta que da la API con la tabla vacía
    // (ajustesController.js). Faltaba desde el gestor de portada (22 oct) y la portada lo daba como error.
    if (metodo === 'GET' && ruta === '/ajustes/home') {
      return json(route, { id: 1, hero_imagenes: [], productos_destacados: [], imagenes_seccion_inspiracion: [], imagen_seccion_sostenibilidad: null });
    }
    if (metodo === 'GET' && ruta === '/muebles') {
      const limite = Number(url.searchParams.get('limit')) || muebles.length;
      return json(route, muebles.slice(0, limite));
    }
    const disp = ruta.match(/^\/muebles\/([^/]+)\/disponibilidad$/);
    if (metodo === 'GET' && disp) {
      return json(route, { disponible: true, fechasOcupadas: [] });
    }
    const detalle = ruta.match(/^\/muebles\/([^/]+)$/);
    if (metodo === 'GET' && detalle) {
      const encontrado = muebles.find((m) => m.id === detalle[1]);
      return encontrado ? json(route, encontrado) : json(route, { error: 'Mueble no encontrado.' }, 404);
    }

    if (metodo === 'POST' && ruta === '/newsletter') {
      const { email, web } = peticion.postDataJSON() || {};
      if (web) return json(route, { success: true });
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
        return json(route, { error: 'Introduce un correo electrónico válido.' }, 400);
      }
      return json(route, { success: true, message: '¡Gracias por suscribirte! Revisa tu correo.' }, 201);
    }

    if (metodo === 'POST' && ruta === '/alertas-disponibilidad') {
      const { mueble_id, email, web } = peticion.postDataJSON() || {};
      if (web) return json(route, { success: true });
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
        return json(route, { error: 'Introduce un correo electrónico válido.' }, 400);
      }
      const pieza = muebles.find((m) => m.id === mueble_id);
      if (!pieza) return json(route, { error: 'Pieza no encontrada.' }, 404);
      if (pieza.estado !== 'alquilado') {
        return json(route, { error: 'Esta pieza no está alquilada actualmente.' }, 400);
      }
      return json(route, {
        success: true,
        message: '¡Apuntado! Te enviaremos un correo en cuanto vuelva a estar disponible.'
      }, 201);
    }

    if (metodo === 'POST' && ruta === '/contacto') {
      const { nombre, email, mensaje, web } = peticion.postDataJSON() || {};
      if (web) return json(route, { success: true });
      if (!nombre || !email || !mensaje) {
        return json(route, { error: 'Faltan campos obligatorios.' }, 400);
      }
      return json(route, { success: true });
    }

    if (metodo === 'POST' && ruta === '/auth/login') {
      const { email, password } = peticion.postDataJSON();
      const usuario = usuarios.find((u) => u.email === email);
      if (!usuario || password !== CONTRASENA) {
        return json(route, { error: 'Email o contraseña incorrectos.' }, 401);
      }
      return json(route, { success: true, token: `access-${usuario.id}`, refreshToken: `refresh-${usuario.id}`, user: usuario });
    }
    if (metodo === 'POST' && ruta === '/auth/refresh') return json(route, { error: 'Sesión caducada.' }, 401);
    if (metodo === 'POST' && ruta === '/auth/logout') return json(route, { success: true });

    // "Mis pedidos" de la cuenta (H45): con cualquier sesión abierta, sin pedidos.
    if (metodo === 'GET' && ruta === '/pedidos/mios') {
      if (!peticion.headers().authorization?.startsWith('Bearer access-')) {
        return json(route, { error: 'No autorizado.' }, 401);
      }
      return json(route, pedidos);
    }

    // Panel de administración: solo con el token del administrador (como verificarAdmin).
    if (ruta.startsWith('/admin/') || ruta === '/pedidos') {
      if (peticion.headers().authorization !== `Bearer access-${ADMIN.id}`) {
        return json(route, { error: 'No autorizado.' }, 401);
      }
      if (ruta === '/admin/muebles') return json(route, muebles);
      if (ruta === '/admin/categorias/con-stats') {
        return json(route, CATEGORIAS.map((c) => ({ ...c, codigo: null, stats: statsVacias })));
      }
      if (ruta === '/admin/mensajes') {
        return json(route, [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nombre: 'Lucía',
            email: 'lucia@correo.test',
            mensaje: '¿Sigue disponible la mesa de roble?',
            leido: false,
            created_at: '2026-10-03T10:00:00Z'
          }
        ]);
      }
      if (metodo === 'GET' && ruta === '/admin/newsletter') {
        return json(route, {
          total: 1,
          suscriptores: [{ id: 'nl-1', email: 'suscriptor@nave5.test', created_at: '2026-10-05T10:00:00Z' }]
        });
      }
      if (metodo === 'GET' && ruta === '/admin/newsletter/csv') {
        return route.fulfill({
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="newsletter-nave5-2026-10-05.csv"'
          },
          body: '\uFEFFid;email;created_at\r\nnl-1;suscriptor@nave5.test;2026-10-05T10:00:00Z\r\n'
        });
      }
      // H37: el panel pide los pedidos por páginas, con el total y los pendientes.
      if (ruta === '/pedidos') {
        return json(route, { pedidos: [], total: 0, pagina: 1, porPagina: 20, totalPaginas: 1, pendientes: 0 });
      }
      if (ruta.startsWith('/admin/dashboard/metricas')) {
        return json(route, { ventas: 0, pedidos: 0, clientes: 0, productos: 0 });
      }
      if (ruta.startsWith('/admin/reservas')) {
        return json(route, { reservas: [], total: 0 });
      }
    }

    sinSimular.push(`${metodo} ${ruta}`);
    return json(route, { error: 'Ruta no simulada en los tests E2E.' }, 404);
  });

  return { llamadas, sinSimular };
};

// Recoge los errores de la consola del navegador y las excepciones sin capturar de la página.
export const vigilarConsola = (page) => {
  const errores = [];
  page.on('console', (mensaje) => {
    if (mensaje.type() === 'error') errores.push(mensaje.text());
  });
  page.on('pageerror', (error) => errores.push(error.message));
  return errores;
};

// El banner de cookies sale en la primera visita y tapa parte de la página: se elige "Solo
// esenciales", como haría un visitante.
export const cerrarCookies = async (page) => {
  const boton = page.getByRole('button', { name: 'Solo esenciales' });
  if (await boton.isVisible().catch(() => false)) await boton.click();
};
