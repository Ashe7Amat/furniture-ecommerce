// Flujos E2E de las mejoras v2: newsletter, selector de idioma, filtros por URL y chips,
// comparador de piezas, ficha enriquecida (visor ampliado, escala visual, vistos recientemente,
// stock múltiple en cesta, aviso de disponibilidad) y selección compartida + presupuesto de rodaje.
import { test, expect } from '@playwright/test';
import { simularApi, vigilarConsola, cerrarCookies, MUEBLES, MUEBLES_V2 } from './apiSimulada';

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

test('selector de idioma en cabecera: alterna ES -> EN -> CA -> ES actualizando la interfaz', async ({ page }) => {
  const errores = vigilarConsola(page);
  const { sinSimular } = await simularApi(page);

  await page.goto('/');
  await cerrarCookies(page);

  const selector = page.getByRole('group', { name: /Selector de idioma|Language selector|Selector d’idioma/ });
  const btnEs = selector.locator('button', { hasText: /^ES$/ });
  const btnEn = selector.locator('button', { hasText: /^EN$/ });
  const btnCa = selector.locator('button', { hasText: /^CA$/ });

  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(btnEs).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Ver catálogo', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Únete a nuestra newsletter' })).toBeVisible();

  await btnEn.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(btnEn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Browse catalog', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Join our newsletter' })).toBeVisible();

  await btnCa.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
  await expect(btnCa).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Veure catàleg', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Uneix-te a la nostra newsletter' })).toBeVisible();

  await btnEs.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(btnEs).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Ver catálogo', exact: true })).toBeVisible();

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
