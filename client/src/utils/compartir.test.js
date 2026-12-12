import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  urlWhatsappPieza,
  urlWhatsappCesta,
  urlWhatsappSeleccion,
  urlWhatsappRodaje,
  compartirPieza
} from './compartir';
import { BRAND } from '../theme/brand.config';

describe('compartir utils', () => {
  const originalShare = navigator.share;
  const originalClipboard = navigator.clipboard;

  afterEach(() => {
    Object.defineProperty(navigator, 'share', { value: originalShare, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: originalClipboard, configurable: true });
  });

  it('urlWhatsappPieza genera enlace con teléfono limpio o sin teléfono', () => {
    const mueble = { id: 'm1', nombre: 'Silla Tolix', referencia: 'NAV-SIL-001' };

    const conTel = urlWhatsappPieza(mueble, { telefono: '+34 600 11 22 33', url: 'https://nave5.test/m1' });
    expect(conTel).toMatch(/^https:\/\/wa\.me\/34600112233\?text=/);
    expect(decodeURIComponent(conTel)).toContain('"Silla Tolix" (Ref. NAV-SIL-001)');

    const sinTel = urlWhatsappPieza({ id: 'm2', nombre: 'Mesa' }, { telefono: '', url: 'https://nave5.test/m2' });
    expect(sinTel).toMatch(/^https:\/\/wa\.me\/\?text=/);

    const sinUrl = urlWhatsappPieza(null, { telefono: '' });
    expect(decodeURIComponent(sinUrl)).toContain('"esta pieza"');
  });

  it('urlWhatsappPieza formatea en los 4 idiomas (es/ca/en/fr) con precio, medidas y enlace con slug', () => {
    const mueble = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      nombre: 'Aparador de roble',
      referencia: 'NAV-APA-012',
      precio_venta: 680,
      medidas: '180 x 45 x 82 cm',
      traducciones: {
        ca: { nombre: 'Aparador de roure' },
        en: { nombre: 'Oak sideboard' },
        fr: { nombre: 'Buffet en chêne' },
      },
    };
    const urlEsperada = `${BRAND.web}/mueble/aparador-de-roble-123e4567-e89b-12d3-a456-426614174000`;

    const msgEs = decodeURIComponent(urlWhatsappPieza(mueble, { telefono: '34600112233', lang: 'es' }));
    expect(msgEs).toContain('Hola, me interesa "Aparador de roble" (Ref. NAV-APA-012)');
    expect(msgEs).toContain('• Precio: 680 €');
    expect(msgEs).toContain('• Medidas: 180 x 45 x 82 cm');
    expect(msgEs).toContain(urlEsperada);

    const msgCa = decodeURIComponent(urlWhatsappPieza(mueble, { telefono: '34600112233', lang: 'ca' }));
    expect(msgCa).toContain('Hola, m\'interessa "Aparador de roure" (Ref. NAV-APA-012)');
    expect(msgCa).toContain('• Preu: 680 €');
    expect(msgCa).toContain('• Mides: 180 x 45 x 82 cm');
    expect(msgCa).toContain(urlEsperada);

    const msgEn = decodeURIComponent(urlWhatsappPieza(mueble, { telefono: '34600112233', lang: 'en' }));
    expect(msgEn).toContain('Hello, I\'m interested in "Oak sideboard" (Ref. NAV-APA-012)');
    expect(msgEn).toContain('• Price: 680 €');
    expect(msgEn).toContain('• Dimensions: 180 x 45 x 82 cm');
    expect(msgEn).toContain(urlEsperada);

    const msgFr = decodeURIComponent(urlWhatsappPieza(mueble, { telefono: '34600112233', lang: 'fr' }));
    expect(msgFr).toContain('Bonjour, je suis intéressé(e) par « Buffet en chêne » (Réf. NAV-APA-012)');
    expect(msgFr).toContain('• Prix: 680 €');
    expect(msgFr).toContain('• Dimensions: 180 x 45 x 82 cm');
    expect(msgFr).toContain(urlEsperada);
  });

  it('urlWhatsappPieza omite precio oculto, extrae medidas de descripción u omite si faltan, y hace fallback de idioma inválido', () => {
    const sinPrecioConDesc = {
      id: 'm3',
      nombre: 'Lámpara industrial',
      descripcion: 'Lámpara colgante de aluminio, 42 x 42 x 35 cm en buen estado.',
      precio_venta: null,
      precio_alquiler_dia: null,
    };

    const msg = decodeURIComponent(urlWhatsappPieza(sinPrecioConDesc, { telefono: '', lang: 'de' }));
    expect(msg).toContain('Hola, me interesa "Lámpara industrial"');
    expect(msg).not.toContain('Precio');
    expect(msg).not.toContain('Consultar');
    expect(msg).toContain('• Medidas: 42 x 42 x 35 cm');
    expect(msg).toContain(`${BRAND.web}/mueble/lampara-industrial-m3`);

    const alquilerSinMedidas = {
      id: 'm4',
      nombre: 'Butaca',
      descripcion: 'Tapizada en terciopelo verde.',
      precio_venta: null,
      precio_alquiler_dia: 35,
    };

    const msgEn = decodeURIComponent(urlWhatsappPieza(alquilerSinMedidas, { telefono: '', lang: 'en' }));
    expect(msgEn).toContain('• Price: 35 €/day');
    expect(msgEn).not.toContain('Dimensions');
    expect(msgEn).not.toContain('Medidas bajo consulta');

    const msgNullFr = decodeURIComponent(urlWhatsappPieza(null, { telefono: '', lang: 'fr' }));
    expect(msgNullFr).toContain('« cette pièce »');
  });

  it('urlWhatsappPieza ignora medidas literales "Medidas bajo consulta" y recurre a la descripción si tiene medidas', () => {
    const sinMedidasEnDesc = {
      id: 'm5',
      nombre: 'Consola',
      medidas: 'Medidas bajo consulta',
      descripcion: 'Consola restaurada con acabado natural.',
      precio_venta: null,
    };
    const msgSin = decodeURIComponent(
      urlWhatsappPieza(sinMedidasEnDesc, { telefono: '34600000000', lang: 'en' })
    );
    expect(msgSin).not.toContain('Dimensions');
    expect(msgSin).not.toContain('Medidas bajo consulta');

    const conMedidasEnDesc = {
      id: 'm6',
      nombre: 'Consola',
      medidas: 'Medidas bajo consulta',
      descripcion: 'Consola estrecha de 110 x 35 x 78 cm.',
      precio_venta: null,
    };
    const msgCon = decodeURIComponent(
      urlWhatsappPieza(conMedidasEnDesc, { telefono: '34600000000', lang: 'en' })
    );
    expect(msgCon).toContain('• Dimensions: 110 x 35 x 78 cm');
    expect(msgCon).not.toContain('Medidas bajo consulta');
  });

  it('compartirPieza usa navigator.share, clipboard como fallback y devuelve error si falla', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    expect(await compartirPieza({ titulo: 'Mesa', texto: 'Mira', url: 'https://nave5.test/m' })).toBe('compartido');

    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(await compartirPieza()).toBe('copiado');
    expect(writeText).toHaveBeenCalledWith(window.location.href);

    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    expect(await compartirPieza({ url: 'https://nave5.test/m' })).toBe('error');

    Object.defineProperty(navigator, 'share', { value: vi.fn().mockRejectedValue(new Error('Abort')), configurable: true });
    expect(await compartirPieza({ url: 'https://nave5.test/m' })).toBe('error');
  });

  it('urlWhatsappCesta formatea cesta en 4 idiomas con refs, cantidades, modalidad, precios y enlaces', () => {
    const items = [
      {
        id: 'm1-compra',
        productId: 'm1',
        nombre: 'Silla Tolix',
        referencia: 'NAV-SIL-001',
        modalidad: 'compra',
        cantidad: 2,
        precio: 120,
        traducciones: { en: { nombre: 'Tolix Chair' }, fr: { nombre: 'Chaise Tolix' }, ca: { nombre: 'Cadira Tolix' } }
      },
      {
        id: 'm2-alquiler',
        productId: 'm2',
        nombre: 'Mesa roble',
        modalidad: 'alquiler',
        cantidad: 1,
        precio: 30
      }
    ];

    const es = decodeURIComponent(urlWhatsappCesta(items, { telefono: '34600112233', lang: 'es', cartTotal: 270 }));
    expect(es).toContain('Silla Tolix [Ref. NAV-SIL-001] x2 (Compra) — 120 €');
    expect(es).toContain('Mesa roble x1 (Alquiler) — 30 €/día');
    expect(es).toContain(`${BRAND.web}/mueble/silla-tolix-m1`);
    expect(es).toContain('Subtotal estimado: 270 €');

    const ca = decodeURIComponent(urlWhatsappCesta(items, { lang: 'ca', cartTotal: 270 }));
    expect(ca).toContain('Cadira Tolix [Ref. NAV-SIL-001] x2 (Compra)');
    expect(ca).toContain('(Lloguer) — 30 €/dia');

    const en = decodeURIComponent(urlWhatsappCesta(items, { lang: 'en', hayLineasSinPrecio: true, cartTotal: 270 }));
    expect(en).toContain('Tolix Chair [Ref. NAV-SIL-001] x2 (Purchase)');
    expect(en).not.toContain('Estimated subtotal');

    const fr = decodeURIComponent(urlWhatsappCesta([{ nombre: 'Lampe', precio: null }], { lang: 'fr' }));
    expect(fr).toContain('Lampe x1 (Achat)');
    expect(fr).not.toContain('Sous-total');

    expect(decodeURIComponent(urlWhatsappCesta([], { lang: 'es' }))).toContain('consultar por un pedido');
  });

  it('urlWhatsappSeleccion respeta ocultarPrecios, idiomas y urlSeleccion', () => {
    const piezas = [
      { id: 'm1', nombre: 'Silla', referencia: 'NAV-SIL-001', precio_venta: 120, traducciones: { en: { nombre: 'Chair' } } },
      { nombre: 'Sin ID', precio_venta: null }
    ];

    const conPrecio = decodeURIComponent(
      urlWhatsappSeleccion(piezas, { lang: 'en', urlSeleccion: 'https://nave5.test/catalogo?seleccion=m1' })
    );
    expect(conPrecio).toContain('selection of 2 pieces');
    expect(conPrecio).toContain('Chair [Ref. NAV-SIL-001] — 120 €');
    expect(conPrecio).toContain('Selection link: https://nave5.test/catalogo?seleccion=m1');

    const sinPrecio = decodeURIComponent(urlWhatsappSeleccion(piezas.slice(0, 1), { lang: 'es', ocultarPrecios: true }));
    expect(sinPrecio).toContain('1 pieza');
    expect(sinPrecio).not.toContain('120 €');

    expect(decodeURIComponent(urlWhatsappSeleccion([], { lang: 'ca' }))).toContain('selecció de peces');
  });

  it('urlWhatsappRodaje formatea solicitud de rodaje con fechas, tarifas y totales en 4 idiomas', () => {
    const msg = decodeURIComponent(
      urlWhatsappRodaje({
        piezas: [
          { id: 'm1', nombre: 'Sofá Chester', referencia: 'NAV-SOF-001', precio_alquiler_dia: 45 },
          { nombre: 'Lámpara', precio_alquiler_dia: null }
        ],
        nombre: 'Laura',
        productora: 'Estudio Sur',
        fechaInicio: '2026-11-10',
        fechaFin: '2026-11-12',
        notas: 'Entrega mañana',
        resumen: { dias: 3, totalEstimado: 135 },
        lang: 'fr'
      })
    );
    expect(msg).toContain('devis de tournage');
    expect(msg).toContain('Contact: Laura');
    expect(msg).toContain('Production / Studio: Estudio Sur');
    expect(msg).toContain('2026-11-10 → 2026-11-12 (3)');
    expect(msg).toContain('Sofá Chester [Réf. NAV-SOF-001] — 45 €/jour');
    expect(msg).toContain(`${BRAND.web}/mueble/sofa-chester-m1`);
    expect(msg).toContain('Total location estimé: 135 €');
    expect(msg).toContain('Notes: Entrega mañana');

    const min = decodeURIComponent(urlWhatsappRodaje());
    expect(min).toContain('Fechas: Por concretar');
  });

  it('urlWhatsappRodaje tolera nombre, productora y notas nulos sin lanzar excepción', () => {
    const url = urlWhatsappRodaje({ piezas: [], nombre: null, productora: null, notas: null });
    expect(url).toMatch(/^https:\/\/wa\.me\/.*text=/);
    const msg = decodeURIComponent(url);
    expect(msg).toContain('Fechas: Por concretar');
    expect(msg).not.toContain('Contacto:');
    expect(msg).not.toContain('Productora');
    expect(msg).not.toContain('Notas:');
  });
});
