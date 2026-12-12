// Flujos E2E de las mejoras v2: newsletter, selector de idioma, filtros por URL y chips,
// comparador de piezas, ficha enriquecida (visor ampliado, escala visual, vistos recientemente,
// stock múltiple en cesta, aviso de disponibilidad) y selección compartida + presupuesto de rodaje.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { simularApi, vigilarConsola, cerrarCookies, ADMIN, MUEBLES, MUEBLES_V2, CLIENTE, CONTRASENA, PEDIDO_CLIENTE } from './apiSimulada';

test('newsletter del pie: valida un correo incorrecto y completa la suscripción con éxito', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { llamadas, sinSimular } = await simularApi(page);

  await page.goto('/');
  await cerrarCookies(page);

  const footer = page.getByRole('contentinfo');
  const campoEmail = footer.getByRole('textbox', { name: 'Correo electrónico para la newsletter' });
  const boton = footer.getByRole('button', { name: 'Suscribirme' });

  await campoEmail.fill('correo-invalido');
  await boton.click();
  await expect(footer.getByRole('alert')).toHaveText('Introduce un correo electrónico válido.');

  await campoEmail.fill('diseno@nave5.test');
  await boton.click();

  await expect(footer.getByRole('status')).toHaveText('¡Gracias por suscribirte! Revisa tu correo.');
  await expect(campoEmail).toHaveValue('');
  expect(llamadas).toContain('POST /newsletter');
  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

const abrirIdioma = async (page, codigo) => {
  await page.locator('.lang-dropdown-btn').click();
  const menu = page.getByRole('listbox');
  await expect(menu).toBeVisible();
  await menu.getByRole('option').filter({ hasText: new RegExp(`^${codigo}`) }).click();
  await expect(menu).toBeHidden();
};

// Sin recortes: ni la página ni la cabecera se desbordan en horizontal y el selector queda dentro.
const comprobarCabeceraSinRecorte = async (page) => {
  const medidas = await page.evaluate(() => {
    const cabecera = document.querySelector('header');
    const boton = document.querySelector('.lang-dropdown-btn');
    const caja = boton ? boton.getBoundingClientRect() : null;
    return {
      anchoVentana: window.innerWidth,
      scrollPagina: document.documentElement.scrollWidth,
      scrollCabecera: cabecera ? cabecera.scrollWidth : 0,
      anchoCabecera: cabecera ? cabecera.clientWidth : 0,
      selectorDerecha: caja ? caja.right : 0,
      selectorIzquierda: caja ? caja.left : 0
    };
  });
  expect(medidas.scrollPagina).toBeLessThanOrEqual(medidas.anchoVentana);
  expect(medidas.scrollCabecera).toBeLessThanOrEqual(medidas.anchoCabecera);
  expect(medidas.selectorIzquierda).toBeGreaterThanOrEqual(0);
  expect(medidas.selectorDerecha).toBeLessThanOrEqual(medidas.anchoVentana);
};

test('selector de idioma desplegable: recorre ES -> CA -> EN -> FR, traduce tarjetas y no recorta la cabecera a 900px ni a 1440px', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  await page.goto('/');
  await cerrarCookies(page);

  const boton = page.locator('.lang-dropdown-btn');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(boton).toContainText('ES');
  await expect(page.getByRole('link', { name: 'Ver catálogo', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Únete a nuestra newsletter' })).toBeVisible();

  // El desplegable ofrece los 4 idiomas, con el actual marcado.
  await boton.click();
  const opciones = page.getByRole('listbox').getByRole('option');
  await expect(opciones).toHaveCount(4);
  await expect(opciones.filter({ hasText: /^ES/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();

  await abrirIdioma(page, 'CA');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
  await expect(boton).toContainText('CA');
  await expect(page.getByRole('link', { name: 'Veure catàleg', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Uneix-te a la nostra newsletter' })).toBeVisible();

  await abrirIdioma(page, 'EN');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(boton).toContainText('EN');
  await expect(page.getByRole('link', { name: 'Browse catalog', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Join our newsletter' })).toBeVisible();

  await abrirIdioma(page, 'FR');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(boton).toContainText('FR');
  await expect(page.getByRole('link', { name: 'Voir le catalogue', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Rejoignez notre newsletter' })).toBeVisible();

  // La cabecera no se recorta en las dos anchuras de referencia (con el idioma más largo activo).
  for (const ancho of [900, 1440]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    await comprobarCabeceraSinRecorte(page);
  }

  // Las tarjetas del catálogo (foto limpia en disponibles, insignia vendida y vista rápida) también se traducen al francés.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/catalogo');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  const primera = page.locator('.products-grid .product-card').first();
  await expect(primera.locator('.product-badge')).toHaveCount(0);
  await expect(page.locator('.products-grid .product-card .product-badge--sold')).toHaveText('Vendu');
  await expect(primera.locator('.quick-view-btn')).toHaveText('Aperçu rapide');

  await abrirIdioma(page, 'EN');
  await expect(primera.locator('.quick-view-btn')).toHaveText('Quick view');
  await abrirIdioma(page, 'ES');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(primera.locator('.quick-view-btn')).toHaveText('Vista rápida');

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('catálogo: filtros por URL (?material= y ?epoca=), chips quitables y comparador de 2+ piezas', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  await page.goto('/catalogo?material=Acero&epoca=A%C3%B1os%2050');
  await cerrarCookies(page);

  const tarjetas = page.locator('.products-grid .product-card');
  await expect(tarjetas).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 2, name: 'Silla Tolix Verde' })).toBeVisible();

  const chips = page.getByRole('region', { name: 'Filtros activos' });
  await expect(chips.getByRole('button', { name: 'Quitar filtro Material: Acero' })).toBeVisible();
  await expect(chips.getByRole('button', { name: 'Quitar filtro Época: Años 50' })).toBeVisible();

  // Quitar el chip de época amplía a todas las piezas de Acero (m1 y m4).
  await chips.getByRole('button', { name: 'Quitar filtro Época: Años 50' }).click();
  await expect(page).not.toHaveURL(/epoca=/);
  await expect(page).toHaveURL(/material=Acero/);
  await expect(tarjetas).toHaveCount(2);
  await expect(page.getByRole('heading', { level: 2, name: 'Lámpara Industrial Plateada' })).toBeVisible();

  // Limpiar todo restaura el catálogo completo y oculta los chips.
  await chips.getByRole('button', { name: 'Limpiar todo' }).click();
  await expect(tarjetas).toHaveCount(MUEBLES.length);
  await expect(chips).toHaveCount(0);

  // Comparador: añadir 2 piezas, abrir el modal y verificar atributos.
  await page.getByRole('button', { name: 'Comparar Silla Tolix Verde' }).click();
  await page.getByRole('button', { name: 'Comparar Mesa de Roble Restaurada' }).click();

  const barra = page.getByRole('region', { name: 'Comparador de piezas' });
  await expect(barra).toBeVisible();
  await expect(barra).toContainText('Comparar (2/3)');

  await barra.getByRole('button', { name: 'Comparar (2)' }).click();
  const modal = page.getByRole('dialog', { name: 'Comparar piezas (2)' });
  await expect(modal).toBeVisible();
  await expect(modal.getByText('NAV-SIL-001')).toBeVisible();
  await expect(modal.getByText('NAV-MES-001')).toBeVisible();
  await expect(modal.getByText('45 x 45 x 85 cm')).toBeVisible();
  await expect(modal.getByText('180 x 90 x 76 cm')).toBeVisible();
  await expect(modal.getByText('Madera de roble')).toBeVisible();

  await modal.getByRole('button', { name: 'Cerrar comparador' }).click();
  await expect(modal).toBeHidden();

  await barra.getByRole('button', { name: 'Vaciar' }).click();
  await expect(barra).toHaveCount(0);

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('ficha de producto: visor ampliado, escala visual, vistos recientemente, stock múltiple en cesta y aviso de disponibilidad', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { llamadas, sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  // Visitamos primero m3 para poblar "Vistos recientemente" al entrar después en m1.
  await page.goto('/mueble/m3');
  await cerrarCookies(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Mesa de Roble Restaurada' })).toBeVisible();

  await page.goto('/mueble/m1');
  await expect(page.getByRole('heading', { level: 1, name: 'Silla Tolix Verde' })).toBeVisible();

  // 1. Lightbox ("Ampliar imagen") con 2 fotos y zoom.
  await page.getByRole('button', { name: 'Ampliar imagen' }).click();
  const visor = page.getByRole('dialog', { name: 'Galería ampliada de Silla Tolix Verde' });
  await expect(visor).toBeVisible();
  await expect(visor.locator('.lightbox-counter')).toHaveText('1 / 2');
  await visor.getByRole('button', { name: 'Siguiente imagen' }).click();
  await expect(visor.locator('.lightbox-counter')).toHaveText('2 / 2');
  const btnZoom = visor.getByRole('button', { name: 'Ampliar zoom' });
  await btnZoom.click();
  await expect(visor.getByRole('button', { name: 'Reducir zoom' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(visor).toBeHidden();

  // 2. Escala visual dentro de "Detalles del artículo".
  await page.getByRole('button', { name: 'Detalles del artículo' }).click();
  const escala = page.locator('.escala-visual');
  await expect(escala).toBeVisible();
  await expect(escala.locator('svg[role="img"]')).toHaveAttribute(
    'aria-label',
    /45 cm ancho · 45 cm fondo · 85 cm alto frente a una figura humana de 175 cm/
  );

  // 3. Vistos recientemente muestra m3 y excluye m1.
  const vistos = page.getByRole('region', { name: 'Vistos recientemente' });
  await expect(vistos).toBeVisible();
  await expect(vistos.getByRole('heading', { level: 3, name: 'Mesa de Roble Restaurada' })).toBeVisible();
  await expect(vistos.getByRole('heading', { level: 3, name: 'Silla Tolix Verde' })).toHaveCount(0);

  // 4. Selector de stock múltiple (stock = 4) y CartDrawer.
  await expect(page.getByText('4 disponibles')).toBeVisible();
  const aumentar = page.getByRole('button', { name: 'Aumentar cantidad' });
  await aumentar.click();
  await aumentar.click();
  await expect(page.locator('.pd-qty-val')).toHaveText('3');

  await page.locator('.pd-cta-comprar').click();
  const cesta = page.getByRole('dialog', { name: 'Tu Cesta (1)' });
  await expect(cesta).toBeVisible();
  await expect(cesta.locator('.qty-number')).toHaveText('3');
  await expect(cesta).toContainText('540.00 €');

  // Subimos a 4 unidades en la cesta (el máximo del stock) y verificamos que "+" se desactiva.
  const btnMasCesta = cesta.locator('.cart-qty-selector .qty-btn').nth(1);
  await btnMasCesta.click();
  await expect(cesta.locator('.qty-number')).toHaveText('4');
  await expect(cesta).toContainText('720.00 €');
  await expect(btnMasCesta).toBeDisabled();
  await cesta.getByRole('button', { name: 'Cerrar cesta' }).click();

  // 5. Pieza alquilada (m5 en MUEBLES_V2): formulario de aviso de disponibilidad.
  await page.goto('/mueble/m5');
  await expect(page.getByRole('heading', { level: 1, name: 'Mesa Auxiliar de Hierro' })).toBeVisible();
  await expect(page.locator('.pd-cta-rented')).toBeDisabled();

  const cajaAlerta = page.locator('.pd-alerta-disponibilidad');
  await cajaAlerta.getByLabel('Correo electrónico para aviso de disponibilidad').fill('alerta@nave5.test');
  await cajaAlerta.getByRole('button', { name: 'Avisarme' }).click();
  await expect(cajaAlerta.getByRole('status')).toHaveText(
    '¡Apuntado! Te enviaremos un correo en cuanto vuelva a estar disponible.'
  );
  expect(llamadas).toContain('POST /alertas-disponibilidad');

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('selección compartida (/catalogo?seleccion=...) y envío de PresupuestoRodajeModal', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { llamadas, sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  let payloadContacto = null;
  await page.route('http://localhost:5000/api/contacto', async (route) => {
    payloadContacto = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
  });

  await page.goto('/catalogo?seleccion=m1,m3');
  await cerrarCookies(page);

  const banner = page.getByRole('region', { name: 'Selección compartida' });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Selección compartida · 2 piezas');

  const tarjetas = page.locator('.products-grid .product-card');
  await expect(tarjetas).toHaveCount(2);
  await expect(page.getByRole('heading', { level: 2, name: 'Silla Tolix Verde' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Mesa de Roble Restaurada' })).toBeVisible();

  await banner.getByRole('button', { name: 'Solicitar presupuesto de rodaje' }).click();

  const modal = page.getByRole('dialog', { name: 'Presupuesto de rodaje' });
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('25 €/día');
  await expect(modal).toContainText('60 €/día');

  await modal.getByLabel('Nombre completo').fill('Clara Directora');
  await modal.getByLabel('Correo electrónico').fill('clara@rodaje.test');
  await modal.getByLabel('Productora / Estudio').fill('Luz Films');
  await modal.getByLabel('Fecha de inicio').fill('2026-11-10');
  await modal.getByLabel('Fecha de fin').fill('2026-11-12');
  await modal.getByLabel('Notas del rodaje').fill('Rodaje exterior mañana');

  await expect(modal).toContainText('3 días');
  await expect(modal).toContainText('255 €');

  await modal.getByRole('button', { name: 'Solicitar presupuesto' }).click();

  await expect(modal.getByRole('status')).toContainText('Solicitud enviada');
  await expect(modal.getByRole('status')).toContainText('2 piezas');
  expect(payloadContacto).toMatchObject({
    nombre: 'Clara Directora',
    email: 'clara@rodaje.test'
  });
  expect(payloadContacto.mensaje).toContain('SOLICITUD DE PRESUPUESTO DE RODAJE');
  expect(payloadContacto.mensaje).toContain('Silla Tolix Verde');
  expect(payloadContacto.mensaje).toContain('Mesa de Roble Restaurada');
  expect(payloadContacto.mensaje).toContain('255 € (3 días)');

  await modal.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(modal).toBeHidden();
  expect(llamadas).not.toHaveLength(0);
  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('landing /alquiler-rodajes: se llega desde el pie, enseña pasos y condiciones y se traduce a FR', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  await page.goto('/');
  await cerrarCookies(page);

  await page.getByRole('contentinfo').getByRole('link', { name: 'Alquiler para rodajes', exact: true }).click();
  await expect(page).toHaveURL(/\/alquiler-rodajes$/);

  await expect(page.getByRole('heading', { level: 1, name: 'Alquiler para rodajes y eventos' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Cómo alquilar en tres pasos' })).toBeVisible();
  await expect(page.locator('.rodajes-step-card')).toHaveCount(3);
  await expect(page.getByRole('heading', { level: 3, name: 'Fianza reembolsable' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Explorar catálogo en alquiler' })).toHaveAttribute('href', '/catalogo?modalidad=alquiler');
  await expect(page.getByRole('link', { name: 'Solicitar presupuesto' }).first()).toHaveAttribute('href', '/contacto?asunto=alquiler');

  await abrirIdioma(page, 'FR');
  await expect(page.getByRole('heading', { level: 1, name: 'Location pour tournages et événements' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Comment louer en trois étapes' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Caution remboursable' })).toBeVisible();

  await abrirIdioma(page, 'EN');
  await expect(page.getByRole('heading', { level: 1, name: 'Rental for film shoots and events' })).toBeVisible();

  // El hero de la portada también lleva a la landing.
  await abrirIdioma(page, 'ES');
  await page.goto('/');
  await page.getByRole('link', { name: 'Alquilar para rodajes', exact: true }).first().click();
  await expect(page).toHaveURL(/\/alquiler-rodajes$/);

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('ficha: paso mínimo recomendado (puerta / ascensor) y tabla de zonas de envío, traducidos', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  // m3 mide 180 x 90 x 76 cm: su eje más estrecho (76) + 5 cm de maniobra = 81 cm.
  await page.goto('/mueble/m3');
  await cerrarCookies(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Mesa de Roble Restaurada' })).toBeVisible();

  await page.getByRole('button', { name: 'Detalles del artículo' }).click();
  const filaPaso = page.locator('.pd-tech-row').filter({ hasText: 'Paso mínimo recomendado:' });
  await expect(filaPaso).toContainText('81 cm (puerta / ascensor)');

  await page.getByRole('button', { name: 'Envíos y devoluciones' }).click();
  const zonas = page.getByRole('region', { name: 'Zonas y modalidades de entrega' }).or(page.locator('.pd-shipping-zones'));
  await expect(zonas).toBeVisible();
  await expect(zonas.locator('.pd-shipping-row')).toHaveCount(4);
  await expect(zonas.locator('.pd-shipping-rate--free')).toHaveText('Gratis');
  await expect(zonas).toContainText('Área Metropolitana y Cataluña');
  await expect(zonas).toContainText('Presupuesto según pieza');

  // Mismo bloque en francés.
  await abrirIdioma(page, 'FR');
  await expect(page.locator('.pd-tech-row').filter({ hasText: 'Passage minimum recommandé :' })).toContainText('81 cm (porte / ascenseur)');
  await expect(page.locator('.pd-shipping-rate--free')).toHaveText('Gratuit');
  await expect(page.locator('.pd-shipping-zones')).toContainText('Aire métropolitaine et Catalogne');

  // Una pieza que cabe por cualquier puerta (m1: 45 cm) no enseña la fila de paso mínimo.
  await abrirIdioma(page, 'ES');
  await page.goto('/mueble/m1');
  await expect(page.getByRole('heading', { level: 1, name: 'Silla Tolix Verde' })).toBeVisible();
  await page.getByRole('button', { name: 'Detalles del artículo' }).click();
  await expect(page.locator('.pd-tech-row').filter({ hasText: 'Paso mínimo recomendado:' })).toHaveCount(0);

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('contacto: la cita en el almacén exige fecha y antepone la cita al mensaje (siempre en español); se traduce a EN', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  let payloadContacto = null;
  await page.route('http://localhost:5000/api/contacto', async (route) => {
    payloadContacto = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
  });

  await page.goto('/contacto');
  await cerrarCookies(page);

  const consulta = page.getByRole('button', { name: 'Consulta general' });
  const cita = page.getByRole('button', { name: 'Pedir cita en el almacén' });
  await expect(consulta).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Fecha preferida:')).toHaveCount(0);

  await cita.click();
  await expect(cita).toHaveAttribute('aria-pressed', 'true');
  const fecha = page.getByLabel('Fecha preferida:');
  await expect(fecha).toBeVisible();
  await expect(fecha).toHaveAttribute('min', /^\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByLabel('Franja horaria:').locator('option')).toHaveText(['Mañana (10:00 - 14:00)', 'Tarde (16:00 - 19:00)']);

  // Sin fecha, no sale.
  await page.getByLabel('Nombre:').fill('Clara Directora');
  await page.getByLabel('Email:').fill('clara@rodaje.test');
  await page.getByLabel('Mensaje:').fill('Queremos ver sillas para una escena');
  await page.getByRole('button', { name: 'Enviar Mensaje' }).click();
  // El navegador bloquea el envío por el campo de fecha obligatorio (validación nativa).
  expect(await fecha.evaluate((el) => el.validity.valueMissing)).toBe(true);
  await expect(page.locator('.contact-success-msg')).toHaveCount(0);
  expect(payloadContacto).toBeNull();

  const futuro = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  await fecha.fill(futuro);
  await page.getByLabel('Franja horaria:').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Enviar Mensaje' }).click();
  await expect(page.locator('.contact-success-msg')).toContainText('Mensaje enviado con éxito');
  expect(payloadContacto.mensaje).toBe(`[Cita previa en almacén: ${futuro} · Tarde (16:00 - 19:00)]\nQueremos ver sillas para una escena`);

  // En inglés, el mismo selector se etiqueta en inglés (el texto que recibe el equipo sigue siendo español).
  await abrirIdioma(page, 'EN');
  await expect(page.getByRole('button', { name: 'General enquiry' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Book a warehouse visit' }).click();
  await expect(page.getByLabel('Preferred date:')).toBeVisible();
  await expect(page.getByLabel('Time slot:').locator('option')).toHaveText(['Morning (10:00 - 14:00)', 'Afternoon (16:00 - 19:00)']);

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('cuenta: notas de proyecto en favoritos, dossier de estudio (sin precios) y justificante de pedido imprimibles', async ({ page, context }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2, pedidos: [PEDIDO_CLIENTE] });

  // window.open abre la vista imprimible; print() no debe bloquear el navegador de pruebas.
  await context.addInitScript(() => {
    window.print = () => {};
  });
  await page.addInitScript((email) => {
    if (!localStorage.getItem(`kaveFavorites_${email}`)) {
      localStorage.setItem(`kaveFavorites_${email}`, JSON.stringify(['m1', 'm3']));
    }
  }, CLIENTE.email);

  await page.goto('/login');
  await cerrarCookies(page);
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(CLIENTE.email);
  await page.getByPlaceholder('Contraseña', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page).toHaveURL('/');

  // Navegación dentro de la app para conservar el token de acceso en memoria.
  await page.getByRole('link', { name: 'Favoritos', exact: true }).click();
  await expect(page).toHaveURL(/\/cuenta\?tab=favoritos$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Tus Piezas Favoritas' })).toBeVisible();

  // Nota por pieza (se guarda en el navegador y sobrevive a la recarga del componente).
  const nota = page.getByRole('textbox', { name: 'Nota de proyecto para Silla Tolix Verde' });
  await expect(nota).toHaveAttribute('placeholder', 'Nota de proyecto (ej. Salón escena 2)');
  await nota.fill('Salón escena 2 <b>x</b>');
  await expect(nota).toHaveValue('Salón escena 2 <b>x</b>');

  // Opciones de dossier de estudio.
  const opciones = page.getByLabel('Opciones de dossier');
  await expect(opciones).toBeVisible();
  await opciones.getByRole('textbox', { name: 'Nombre del proyecto / estudio' }).fill('Luz Films');
  await opciones.getByLabel('Ocultar precios').check();

  const [dossier] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Imprimir / Guardar PDF' }).click()
  ]);
  await dossier.waitForLoadState('domcontentloaded');
  await expect(dossier.locator('body')).toContainText('Proyecto: Luz Films');
  await expect(dossier.locator('body')).toContainText('Silla Tolix Verde');
  await expect(dossier.locator('body')).toContainText('Nota: Salón escena 2 <b>x</b>'); // escapado: texto, no HTML
  await expect(dossier.locator('.precio')).toHaveCount(0);
  await expect(dossier.locator('.nota b')).toHaveCount(0);
  await dossier.close();

  // Justificante del pedido en inglés: etiquetas traducidas, importes y dirección.
  await abrirIdioma(page, 'EN');
  await page.getByRole('button', { name: 'Order History' }).click();
  const botonJustificante = page.getByRole('button', { name: 'Print receipt' });
  await expect(botonJustificante).toBeVisible();
  const [justificante] = await Promise.all([
    context.waitForEvent('page'),
    botonJustificante.click()
  ]);
  await justificante.waitForLoadState('domcontentloaded');
  const cuerpo = justificante.locator('body');
  await expect(cuerpo).toContainText('Order receipt');
  await expect(cuerpo).toContainText('#ABCD1234');
  await expect(cuerpo).toContainText('Shipped');
  await expect(cuerpo).toContainText('Calle Falsa 123, 08001 Barcelona');
  await expect(cuerpo).toContainText('Silla Tolix Verde');
  await expect(cuerpo).toContainText('(rental/day)');
  await expect(cuerpo).toContainText('205');
  await justificante.close();

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('detección automática del idioma del navegador en primera visita y respeto de elección manual', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' });
  const page = await context.newPage();
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('.lang-dropdown-btn')).toContainText('FR');
  await expect(page.getByRole('link', { name: 'Voir le catalogue', exact: true })).toBeVisible();

  // No debe persistir en localStorage hasta que el usuario elija manualmente
  const guardadoInicial = await page.evaluate(() => Object.entries(localStorage).some(([k]) => k.endsWith('-lang')));
  expect(guardadoInicial).toBe(false);

  // Al cambiar manualmente a ES, persiste al recargar aunque el navegador esté en fr-FR
  await abrirIdioma(page, 'ES');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('link', { name: 'Ver catálogo', exact: true })).toBeVisible();

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
  await context.close();
});

test('lightbox móvil: tira de miniaturas interactiva y cierre por swipe-down', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: 'es-ES'
  });
  const page = await context.newPage();
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  await page.goto('/mueble/m1');
  await cerrarCookies(page);

  await page.getByRole('button', { name: 'Ampliar imagen' }).click();
  const visor = page.getByRole('dialog', { name: 'Galería ampliada de Silla Tolix Verde' });
  await expect(visor).toBeVisible();

  const miniaturas = visor.getByRole('region', { name: 'Miniaturas de la galería' });
  await expect(miniaturas).toBeVisible();
  await miniaturas.getByRole('button', { name: 'Ver imagen 2' }).click();
  await expect(visor.locator('.lightbox-counter')).toHaveText('2 / 2');
  await expect(miniaturas.getByRole('button', { name: 'Ver imagen 2' })).toHaveAttribute('aria-current', 'true');

  // Swipe-down en el visor para cerrarlo
  await visor.locator('.lightbox-stage').evaluate((el) => {
    const start = new TouchEvent('touchstart', {
      bubbles: true,
      touches: [new Touch({ identifier: 1, target: el, clientX: 195, clientY: 220 })]
    });
    const move = new TouchEvent('touchmove', {
      bubbles: true,
      touches: [new Touch({ identifier: 1, target: el, clientX: 195, clientY: 340 })]
    });
    const end = new TouchEvent('touchend', {
      bubbles: true,
      changedTouches: [new Touch({ identifier: 1, target: el, clientX: 195, clientY: 340 })]
    });
    el.dispatchEvent(start);
    el.dispatchEvent(move);
    el.dispatchEvent(end);
  });

  await expect(visor).toBeHidden();
  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
  await context.close();
});

test('admin inventario: botón "Copiar ficha" copia texto formateado con URL slug', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  await page.addInitScript(() => {
    window.__copiado = '';
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (txt) => {
          window.__copiado = txt;
        }
      },
      configurable: true
    });
  });

  await page.goto('/login');
  await cerrarCookies(page);
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(ADMIN.email);
  await page.getByPlaceholder('Contraseña', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page).toHaveURL('/');

  await page.getByRole('button', { name: 'Cuenta' }).click();
  await page.getByRole('link', { name: /Panel/ }).first().click();
  await expect(page).toHaveURL('/admin');

  const barra = page.getByRole('navigation').filter({ has: page.getByRole('button', { name: 'Resumen' }) });
  await barra.getByRole('button', { name: 'Gestionar Inventario' }).click();

  const btnCopiar = page.getByRole('button', { name: 'Copiar ficha de Silla Tolix Verde' });
  await expect(btnCopiar).toBeVisible();
  await btnCopiar.click();

  await expect(btnCopiar).toContainText('Copiado');
  await expect(page.getByText('Ficha copiada al portapapeles')).toBeVisible();

  const textoCopiado = await page.evaluate(() => window.__copiado);
  expect(textoCopiado).toContain('Silla Tolix Verde (Ref. NAV-SIL-001)');
  expect(textoCopiado).toContain('Medidas: 45 x 45 x 85 cm');
  expect(textoCopiado).toContain('Precio: 180 €');
  expect(textoCopiado).toContain('Alquiler: 25 €/día');
  expect(textoCopiado).toContain('/mueble/silla-tolix-verde-m1');

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('R1: portada editorial por categorías, Sobre nosotros, Sostenibilidad, showroom y FAQ con JSON-LD en Contacto, 404 con sugerencias y footer', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  // 1. Portada: tarjetas editoriales de categorías con recuento real de disponibles y fallback monograma
  await page.goto('/');
  await cerrarCookies(page);

  const seccionCategorias = page.getByRole('region', { name: 'Compra por categoría' });
  await expect(seccionCategorias).toBeVisible();
  const tarjetasCat = seccionCategorias.locator('.home-cat-card');
  await expect(tarjetasCat).toHaveCount(2);

  // En MUEBLES: Mobiliario tiene m1, m3, m5 disponibles (m2 vendido) = 3; Decoración y hogar tiene m4 = 1.
  const cardMobiliario = tarjetasCat.filter({ hasText: 'Mobiliario' });
  await expect(cardMobiliario).toContainText('3 piezas disponibles');
  await expect(cardMobiliario.locator('.home-cat-monogram')).toHaveText('MO');

  const cardDecoracion = tarjetasCat.filter({ hasText: 'Decoración y hogar' });
  await expect(cardDecoracion).toContainText('1 pieza disponible');

  // Footer arquitectónico con banda de marca y enlaces útiles
  const footer = page.getByRole('contentinfo');
  await expect(footer.locator('.footer-brand-name')).toHaveText('Nave 5 Barcelona');
  await expect(footer.getByRole('link', { name: /Instagram @nave5bcn/i })).toHaveAttribute('target', '_blank');
  await expect(footer.getByRole('link', { name: /Cómo llegar/i })).toHaveAttribute('target', '_blank');

  // 2. Sobre nosotros y Sostenibilidad: hero partido con foto real del almacén
  await page.goto('/sobre-nosotros');
  await expect(page.getByRole('heading', { level: 1, name: 'Nave 5 Barcelona' })).toBeVisible();
  await expect(page.locator('.info-hero-split img')).toHaveAttribute('src', '/img/hero-almacen.webp');
  await expect(page.locator('.info-editorial-card')).toHaveCount(3);

  await page.goto('/sostenibilidad');
  await expect(page.getByRole('heading', { level: 1, name: 'Sostenibilidad y Restauración' })).toBeVisible();
  await expect(page.locator('.info-hero-split img')).toHaveAttribute('src', '/img/galeria-butacas.webp');
  await expect(page.locator('.info-editorial-card')).toHaveCount(3);

  // 3. Contacto: tarjeta de showroom, acordeón FAQ (7 preguntas) y JSON-LD FAQPage
  await page.goto('/contacto');
  const showroom = page.locator('.contact-showroom-card');
  await expect(showroom).toBeVisible();
  await expect(showroom.getByRole('heading', { level: 2, name: 'Visita el showroom' })).toBeVisible();
  await expect(showroom).toContainText('Lunes a viernes, 10:00 – 19:00');
  await expect(showroom.getByRole('link', { name: /Cómo llegar/i })).toBeVisible();

  const faqTriggers = page.locator('.contact-faq-trigger');
  await expect(faqTriggers).toHaveCount(7);
  await expect(faqTriggers.first()).toHaveAttribute('aria-expanded', 'true');
  await expect(faqTriggers.nth(1)).toHaveAttribute('aria-expanded', 'false');
  await faqTriggers.nth(1).click();
  await expect(faqTriggers.nth(1)).toHaveAttribute('aria-expanded', 'true');
  await expect(faqTriggers.first()).toHaveAttribute('aria-expanded', 'false');

  const faqJsonLd = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) =>
    scripts.map((s) => {
      try {
        return JSON.parse(s.textContent || '{}');
      } catch {
        return null;
      }
    }).find((obj) => obj && obj['@type'] === 'FAQPage')
  );
  expect(faqJsonLd).toBeTruthy();
  expect(faqJsonLd.mainEntity).toHaveLength(7);

  // 4. 404 con sugerencias disponibles del catálogo (excluye vendidas como m2)
  await page.goto('/pagina-inexistente');
  await expect(page.getByRole('heading', { level: 1, name: 'Esta pieza no está en el almacén' })).toBeVisible();
  const sugerencias = page.getByRole('region', { name: 'Piezas disponibles ahora en el almacén' });
  await expect(sugerencias).toBeVisible();
  await expect(sugerencias.locator('.product-card')).toHaveCount(3);
  await expect(sugerencias.getByText('Silla Thonet Curvada')).toHaveCount(0);

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('R2.4: CartDrawer (4:5, sugerencias en vacía y WhatsApp de cesta) y QuickViewModal', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  // 1. Cesta vacía: sugerencias de categoría navegables
  await page.goto('/catalogo');
  await cerrarCookies(page);

  await page.getByRole('button', { name: 'Cesta', exact: true }).click();
  const cestaVacia = page.getByRole('dialog', { name: 'Tu Cesta (0)' });
  await expect(cestaVacia).toBeVisible();
  await expect(cestaVacia.locator('.cart-empty-cat-link')).toHaveCount(4);
  await cestaVacia.locator('.cart-empty-cat-link', { hasText: 'Iluminación' }).click();
  await expect(cestaVacia).toBeHidden();
  await expect(page).toHaveURL(/categoria=Iluminaci/);

  // 2. QuickViewModal: metadatos, enlace WhatsApp y enlace a ficha completa
  await page.goto('/catalogo');
  const tarjetaTolix = page.locator('.products-grid .product-card', { hasText: 'Silla Tolix Verde' });
  await tarjetaTolix.hover();
  await tarjetaTolix.locator('.quick-view-btn').click();

  const qv = page.getByRole('dialog', { name: 'Silla Tolix Verde' });
  await expect(qv).toBeVisible();
  await expect(qv.locator('.qv-meta-pills')).toContainText('45 x 45 x 85 cm');
  await expect(qv.locator('.qv-meta-pills')).toContainText('Acero');
  await expect(qv.locator('.qv-meta-pills')).toContainText('Años 50');
  const qvWaHref = await qv.locator('.qv-link-whatsapp').getAttribute('href');
  expect(decodeURIComponent(qvWaHref)).toContain('"Silla Tolix Verde" (Ref. NAV-SIL-001)');
  await expect(qv.locator('.qv-link-full')).toHaveAttribute('href', '/mueble/silla-tolix-verde-m1');

  // Añadir a la cesta desde QuickViewModal abre la cesta; comprobar miniaturas 4:5 + WhatsApp de cesta
  await qv.getByRole('button', { name: 'Añadir a la cesta' }).click();
  await expect(qv).toBeHidden();

  const cesta = page.getByRole('dialog', { name: 'Tu Cesta (1)' });
  await expect(cesta).toBeVisible();

  const estiloImg = await cesta.locator('.cart-item-img-container').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { aspectRatio: getComputedStyle(el).aspectRatio, esVertical: r.height > r.width };
  });
  expect(estiloImg.aspectRatio).toBe('4 / 5');
  expect(estiloImg.esVertical).toBe(true);

  const waCestaHref = decodeURIComponent((await cesta.locator('.cart-whatsapp-btn').getAttribute('href')) || '');
  expect(waCestaHref).toContain('Silla Tolix Verde [Ref. NAV-SIL-001] x1 (Compra)');
  expect(waCestaHref).toContain('180 €');
  expect(waCestaHref).toContain('/mueble/silla-tolix-verde-m1');

  // En francés el enlace de WhatsApp de la cesta también se traduce
  await cesta.getByRole('button', { name: 'Cerrar cesta' }).click();
  await abrirIdioma(page, 'FR');
  await page.getByRole('button', { name: /Panier, 1/i }).click();
  const cestaFr = page.getByRole('dialog', { name: /Votre panier \(1\)/i });
  const waCestaFr = decodeURIComponent((await cestaFr.locator('.cart-whatsapp-btn').getAttribute('href')) || '');
  expect(waCestaFr).toContain('Achat');
  expect(waCestaFr).toContain('Réf. NAV-SIL-001');

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('R2.5 + R3.8: ProductDetail teclado ←/→, barra sticky móvil, swipe táctil y Ficha técnica PDF', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: 'es-ES'
  });
  await context.addInitScript(() => {
    window.print = () => {};
  });
  const page = await context.newPage();
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  await page.goto('/mueble/m1');
  await cerrarCookies(page);

  const galeriaWrap = page.getByRole('region', { name: 'Galería de imágenes' });
  await expect(galeriaWrap.locator('.pd-photo-counter')).toHaveText('1 / 2');

  // Navegación con teclado ← / →
  await galeriaWrap.focus();
  await page.keyboard.press('ArrowRight');
  await expect(galeriaWrap.locator('.pd-photo-counter')).toHaveText('2 / 2');
  await page.keyboard.press('ArrowLeft');
  await expect(galeriaWrap.locator('.pd-photo-counter')).toHaveText('1 / 2');

  // Swipe horizontal táctil sobre la foto principal
  await galeriaWrap.evaluate((el) => {
    const start = new TouchEvent('touchstart', {
      bubbles: true,
      touches: [new Touch({ identifier: 1, target: el, clientX: 280, clientY: 200 })]
    });
    const end = new TouchEvent('touchend', {
      bubbles: true,
      changedTouches: [new Touch({ identifier: 1, target: el, clientX: 120, clientY: 205 })]
    });
    el.dispatchEvent(start);
    el.dispatchEvent(end);
  });
  await expect(galeriaWrap.locator('.pd-photo-counter')).toHaveText('2 / 2');

  // Barra sticky móvil al hacer scroll sin desbordamiento horizontal
  await page.evaluate(() => window.scrollTo(0, 1200));
  const sticky = page.getByRole('complementary', { name: 'Acciones del producto' });
  await expect(sticky).toBeVisible();
  const overflowMovil = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflowMovil).toBe(false);

  // Ficha técnica PDF (con precio y sin precio)
  await page.evaluate(() => window.scrollTo(0, 0));
  const chkSinPrecio = page.locator('.pd-pdf-toggle input[type="checkbox"]');
  await chkSinPrecio.check();
  const [pdfSinPrecio] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Ficha técnica PDF' }).click()
  ]);
  await pdfSinPrecio.waitForLoadState('domcontentloaded');
  await expect(pdfSinPrecio.locator('body')).toContainText('Silla Tolix Verde');
  await expect(pdfSinPrecio.locator('body')).toContainText('NAV-SIL-001');
  await expect(pdfSinPrecio.locator('body')).toContainText('45 x 45 x 85 cm');
  await expect(pdfSinPrecio.locator('svg')).toBeVisible();
  await expect(pdfSinPrecio.locator('body')).not.toContainText('180 €');
  await pdfSinPrecio.close();

  await chkSinPrecio.uncheck();
  const [pdfConPrecio] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Ficha técnica PDF' }).click()
  ]);
  await pdfConPrecio.waitForLoadState('domcontentloaded');
  await expect(pdfConPrecio.locator('body')).toContainText('180 €');
  await pdfConPrecio.close();

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
  await context.close();
});

test('R2.6: catálogo vivo (?orden=recientes y badge Nuevo <= 14 días en 4 idiomas)', async ({ page }) => {
  const errores = vigilarConsola(page);
  const hace2Dias = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
  const hace1Dia = new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString();
  const hace40Dias = new Date(Date.now() - 40 * 24 * 3600 * 1000).toISOString();

  const mueblesConFechas = [
    { ...MUEBLES[0], created_at: hace40Dias },
    { ...MUEBLES[2], created_at: hace2Dias },
    { ...MUEBLES[1], created_at: hace1Dia } // vendida aunque reciente: conserva Vendido, no Nuevo
  ];
  const { sinSimular } = await simularApi(page, { muebles: mueblesConFechas });

  await page.goto('/catalogo');
  await cerrarCookies(page);

  // Solo la pieza disponible <= 14 días muestra el badge Nuevo
  const cardAntigua = page.locator('.products-grid .product-card', { hasText: 'Silla Tolix Verde' });
  const cardNueva = page.locator('.products-grid .product-card', { hasText: 'Mesa de Roble Restaurada' });
  const cardVendida = page.locator('.products-grid .product-card', { hasText: 'Silla Thonet Curvada' });

  await expect(cardAntigua.locator('.product-badge')).toHaveCount(0);
  await expect(cardNueva.locator('.product-badge--new')).toHaveText('Nuevo');
  await expect(cardVendida.locator('.product-badge--sold')).toHaveText('Vendido');
  await expect(cardVendida.locator('.product-badge--new')).toHaveCount(0);

  // Ordenar por Más recientes (?orden=recientes)
  await page.getByLabel('Ordenar por', { exact: true }).selectOption('recientes');
  await expect(page).toHaveURL(/orden=recientes/);
  await expect(page.locator('.products-grid .product-title')).toHaveText([
    'Silla Thonet Curvada',
    'Mesa de Roble Restaurada',
    'Silla Tolix Verde'
  ]);

  await abrirIdioma(page, 'EN');
  await expect(cardNueva.locator('.product-badge--new')).toHaveText('New');
  await abrirIdioma(page, 'FR');
  await expect(cardNueva.locator('.product-badge--new')).toHaveText('Nouveau');

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('R3.8 + R3.9: modo Proyecto/Selección en Favoritos sin login, orientador en /alquiler-rodajes y WhatsApp en PresupuestoRodajeModal', async ({ page, context }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page, { muebles: MUEBLES_V2 });

  await context.addInitScript(() => {
    window.print = () => {};
    window.__copiado = '';
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (txt) => {
          window.__copiado = txt;
        }
      },
      configurable: true
    });
  });
  await page.addInitScript(() => {
    localStorage.setItem('kaveFavorites_guest', JSON.stringify(['m1', 'm3']));
  });

  // 1. /catalogo?favorites=true sin iniciar sesión
  await page.goto('/catalogo?favorites=true');
  await cerrarCookies(page);

  const toolbar = page.locator('.catalog-favorites-toolbar');
  await expect(toolbar).toBeVisible();
  await expect(toolbar).toContainText('Proyecto / Selección (2)');

  // Copiar enlace de selección (?seleccion=...)
  await toolbar.getByRole('button', { name: 'Copiar enlace de selección' }).click();
  await expect(page.getByText('Enlace de selección copiado al portapapeles.')).toBeVisible();
  const enlaceCopiado = await page.evaluate(() => window.__copiado);
  expect(enlaceCopiado).toMatch(/\/catalogo\?seleccion=m1(%2C|,)m3/);

  // Ocultar precios afecta al enlace de WhatsApp y al dossier PDF
  const chkOcultar = toolbar.getByLabel('Ocultar precios');
  const waBtn = toolbar.locator('.catalog-seleccion-btn--whatsapp');
  expect(decodeURIComponent((await waBtn.getAttribute('href')) || '')).toContain('180 €');
  await chkOcultar.check();
  expect(decodeURIComponent((await waBtn.getAttribute('href')) || '')).not.toContain('180 €');

  const [dossier] = await Promise.all([
    context.waitForEvent('page'),
    toolbar.getByRole('button', { name: 'Descargar dossier PDF' }).click()
  ]);
  await dossier.waitForLoadState('domcontentloaded');
  await expect(dossier.locator('body')).toContainText('Silla Tolix Verde');
  await expect(dossier.locator('.precio')).toHaveCount(0);
  await dossier.close();

  // PresupuestoRodajeModal desde Favoritos: enlace 1-clic WhatsApp en ES
  await toolbar.getByRole('button', { name: 'Pedir presupuesto de rodaje' }).click();
  const modalRodaje = page.getByRole('dialog', { name: 'Presupuesto de rodaje' });
  await expect(modalRodaje).toBeVisible();
  await modalRodaje.getByLabel('Productora / Estudio').fill('Estudio Norte');
  await modalRodaje.getByLabel('Fecha de inicio').fill('2026-11-10');
  await modalRodaje.getByLabel('Fecha de fin').fill('2026-11-12');
  const waRodaje = decodeURIComponent((await modalRodaje.locator('.pr-btn-whatsapp').getAttribute('href')) || '');
  expect(waRodaje).toContain('Estudio Norte');
  expect(waRodaje).toContain('Silla Tolix Verde [Ref. NAV-SIL-001]');
  expect(waRodaje).toContain('255 €');
  await modalRodaje.getByRole('button', { name: 'Cerrar ventana' }).click();

  // 2. Orientador interactivo en /alquiler-rodajes
  await page.goto('/alquiler-rodajes');
  const orientador = page.locator('#rodajes-orientador');
  await expect(orientador).toBeVisible();
  await expect(orientador).toContainText('Tarifa diaria estándar (1–6 días)');

  await orientador.getByRole('button', { name: '7 días' }).click();
  await orientador.getByLabel('Tarifa diaria orientativa (€/día)').fill('100');
  await orientador.getByRole('button', { name: 'Entrega en localización' }).click();

  await expect(orientador).toContainText('700 €');
  await expect(orientador).toContainText('210 €');
  await expect(orientador).toContainText('Tarifa especial producción (7+ días)');
  await expect(orientador).toContainText('Transporte cotizado según volumen y localización.');
  await expect(orientador.locator('.rodajes-orientador-cta')).toHaveAttribute('href', '/catalogo?modalidad=alquiler');

  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

test('R4.10: admin filtros Sin traducciones / Sin medidas, Copiar fichas en lote y vista previa OG/WhatsApp en vivo', async ({ page }) => {
  const errores = vigilarConsola(page);
  const mueblesAdmin = [
    {
      ...MUEBLES_V2[0],
      traducciones: {
        ca: { nombre: 'Cadira Tolix Verda' },
        en: { nombre: 'Green Tolix Chair' },
        fr: { nombre: 'Chaise Tolix Verte' }
      }
    },
    {
      ...MUEBLES_V2[2],
      medidas: null,
      traducciones: {}
    }
  ];
  const { sinSimular } = await simularApi(page, { muebles: mueblesAdmin });

  await page.addInitScript(() => {
    window.__copiado = '';
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (txt) => {
          window.__copiado = txt;
        }
      },
      configurable: true
    });
  });

  await page.goto('/login');
  await cerrarCookies(page);
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(ADMIN.email);
  await page.getByPlaceholder('Contraseña', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page).toHaveURL('/');

  await page.getByRole('button', { name: 'Cuenta' }).click();
  await page.getByRole('link', { name: /Panel/ }).first().click();
  await expect(page).toHaveURL('/admin');

  const barra = page.getByRole('navigation').filter({ has: page.getByRole('button', { name: 'Resumen' }) });
  await barra.getByRole('button', { name: 'Gestionar Inventario' }).click();

  // Filtros rápidos Sin traducciones y Sin medidas
  const btnSinTrad = page.locator('.inv-quick-chip', { hasText: 'Sin traducciones' });
  const btnSinMed = page.locator('.inv-quick-chip', { hasText: 'Sin medidas' });
  await expect(btnSinTrad).toContainText('1');
  await expect(btnSinMed).toContainText('1');

  await btnSinTrad.click();
  await expect(page.locator('.inventory-list-item')).toHaveCount(1);
  await expect(page.locator('.inventory-list-item')).toContainText('Mesa de Roble Restaurada');
  await btnSinTrad.click();
  await expect(page.locator('.inventory-list-item')).toHaveCount(2);

  await btnSinMed.click();
  await expect(page.locator('.inventory-list-item')).toHaveCount(1);
  await btnSinMed.click();

  // Acción en lote: Copiar fichas
  await page.getByRole('checkbox', { name: 'Seleccionar Silla Tolix Verde' }).check();
  await page.getByRole('checkbox', { name: 'Seleccionar Mesa de Roble Restaurada' }).check();
  await expect(page.locator('.bulk-bar')).toContainText('2 seleccionados');
  await page.locator('.bulk-bar').getByRole('button', { name: 'Copiar fichas' }).click();
  await expect(page.getByText('2 fichas copiadas al portapapeles')).toBeVisible();

  const textoLote = await page.evaluate(() => window.__copiado);
  expect(textoLote).toContain('Silla Tolix Verde (Ref. NAV-SIL-001)');
  expect(textoLote).toContain('\n\n---\n\n');
  expect(textoLote).toContain('Mesa de Roble Restaurada (Ref. NAV-MES-001)');

  // Vista previa social (OG / WhatsApp) en vivo al editar
  await page.locator('.inventory-list-item', { hasText: 'Silla Tolix Verde' }).getByRole('button', { name: 'Editar', exact: true }).click();
  const modalEdit = page.locator('.admin-modal-content');
  const ogPreview = modalEdit.locator('.og-preview-box');
  await expect(ogPreview).toBeVisible();
  await expect(ogPreview.locator('.og-preview-domain')).toHaveText('nave5barcelona.com');
  await expect(ogPreview.locator('.og-preview-title')).toHaveText('Silla Tolix Verde | Nave 5 Barcelona');
  await expect(ogPreview.locator('.og-preview-price')).toHaveText('180 €');

  await modalEdit.locator('input[type="text"]').nth(1).fill('Silla Tolix Edición');
  await modalEdit.locator('input[type="number"]').first().fill('240');
  await expect(ogPreview.locator('.og-preview-title')).toHaveText('Silla Tolix Edición | Nave 5 Barcelona');
  await expect(ogPreview.locator('.og-preview-price')).toHaveText('240 €');

  await modalEdit.getByRole('button', { name: 'Cerrar' }).click();
  expect(sinSimular).toEqual([]);
  expect(errores).toEqual([]);
});

for (const tema of ['light', 'dark']) {
  for (const [nombre, ruta] of [
    ['sobre nosotros', '/sobre-nosotros'],
    ['sostenibilidad', '/sostenibilidad'],
    ['alquiler rodajes', '/alquiler-rodajes'],
    ['favoritos proyecto', '/catalogo?favorites=true']
  ]) {
    test(`accesibilidad WCAG AA (${nombre}, ${tema})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: tema });
      await simularApi(page, { muebles: MUEBLES_V2 });
      await page.addInitScript(() => {
        localStorage.setItem('kaveFavorites_guest', JSON.stringify(['m1', 'm3']));
      });
      await page.goto(ruta);
      await cerrarCookies(page);
      await page.waitForLoadState('networkidle');

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const graves = violations
        .filter((v) => ['serious', 'critical'].includes(v.impact))
        .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(graves).toEqual([]);

      const { violations: titulos } = await new AxeBuilder({ page })
        .withRules(['heading-order', 'page-has-heading-one'])
        .analyze();
      expect(titulos).toEqual([]);
    });
  }
}
