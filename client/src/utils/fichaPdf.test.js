import { describe, it, expect, vi, afterEach } from 'vitest';
import { generarHtmlFichaPdf, abrirFichaPdf } from './fichaPdf';
import { BRAND } from '../theme/brand.config';

describe('fichaPdf', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const PIEZA = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    nombre: 'Aparador <script>alert(1)</script> de roble',
    referencia: 'NAV-APA-001',
    categoria: 'Aparadores',
    estado: 'disponible',
    stock: 2,
    precio_venta: 680,
    medidas: '180 x 60 x 82 cm',
    material: 'Roble macizo',
    epoca: 'Años 60',
    descripcion: 'Pieza restaurada en taller.\nLista para entregar.',
    imagenes: [
      'https://img.test/1.jpg',
      'https://img.test/2.jpg',
      'https://img.test/3.jpg',
      'javascript:alert(1)',
      'https://img.test/4.jpg',
      'https://img.test/5.jpg'
    ],
    traducciones: {
      en: {
        nombre: 'Oak sideboard',
        material: 'Solid oak',
        epoca: '1960s',
        descripcion: 'Restored in our workshop.'
      },
      fr: {
        nombre: 'Buffet en chêne'
      }
    }
  };

  it('generarHtmlFichaPdf genera ficha A4 escapada, con QR, paso mínimo, fotos seguras y sin teléfono provisional', () => {
    const html = generarHtmlFichaPdf(PIEZA);

    expect(html).toContain('@page { size: A4; margin: 14mm; }');
    expect(html).not.toContain('<script>');
    expect(html).toContain('Aparador &lt;script&gt;alert(1)&lt;/script&gt; de roble');
    expect(html).toContain('NAV-APA-001');
    expect(html).toContain('680 €');
    expect(html).toContain('180 x 60 x 82 cm');
    expect(html).toContain('65 cm (puerta / ascensor)');
    expect(html).toContain('Roble macizo');
    expect(html).toContain('Años 60');
    expect(html).toContain('Disponible (2 uds.)');
    expect(html).toContain(BRAND.nombre);
    expect(html).toContain(BRAND.contacto.email);
    expect(html).not.toContain(BRAND.contacto.telefono);
    expect(html).toContain('https://img.test/1.jpg');
    expect(html).toContain('https://img.test/4.jpg');
    expect(html).not.toContain('https://img.test/5.jpg');
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).toContain(`<svg`);
    expect(html).toContain(`data-qr="${BRAND.web}/mueble/`);
  });

  it('oculta precio si ocultarPrecios es true y traduce campos en CA/EN/FR', () => {
    const htmlEn = generarHtmlFichaPdf(PIEZA, BRAND, { ocultarPrecios: true, lang: 'en' });
    expect(htmlEn).toContain('<html lang="en">');
    expect(htmlEn).toContain('Oak sideboard');
    expect(htmlEn).toContain('Sideboards');
    expect(htmlEn).toContain('Solid oak');
    expect(htmlEn).toContain('1960s');
    expect(htmlEn).not.toContain('680 €');
    expect(htmlEn).not.toContain('>Price<');

    const htmlFr = generarHtmlFichaPdf({ ...PIEZA, estado: 'alquilado' }, BRAND, { lang: 'fr' });
    expect(htmlFr).toContain('Buffet en chêne');
    expect(htmlFr).toContain('Actuellement loué');
  });

  it('soporta piezas sin fotos, vendidas/agotadas, opciones nulas e idioma inválido', () => {
    const htmlVendida = generarHtmlFichaPdf(
      { id: 'm9', nombre: 'Silla', estado: 'vendido', imagenes: [] },
      { nombre: 'Marca "Demo"', contacto: {} },
      { lang: 'de' }
    );
    expect(htmlVendida).toContain('<html lang="es">');
    expect(htmlVendida).toContain('Vendido');
    expect(htmlVendida).toContain('Sin foto');
    expect(htmlVendida).toContain('Marca &quot;Demo&quot;');

    const htmlAgotada = generarHtmlFichaPdf({ id: 'm10', stock: 0 }, null, null);
    expect(htmlAgotada).toContain('Agotado');
    expect(htmlAgotada).toContain('Pieza');

    const htmlNull = generarHtmlFichaPdf(null);
    expect(htmlNull).toContain('Disponible');
  });

  it('bloquea URLs protocol-relative (//) y javascript: en imagenes', () => {
    const html = generarHtmlFichaPdf({
      id: 'm11',
      nombre: 'Mesa test',
      imagenes: ['//evil.com/x.jpg', 'javascript:alert(1)']
    });
    expect(html).not.toContain('evil.com');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('Sin foto');
  });

  it('abrirFichaPdf imprime en ventana o descarga HTML si el popup está bloqueado', () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    const focus = vi.fn();
    const print = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus, print });

    expect(abrirFichaPdf(PIEZA)).toBe('impreso');
    expect(doc.write).toHaveBeenCalled();
    expect(print).toHaveBeenCalled();

    vi.spyOn(window, 'open').mockReturnValue(null);
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:ficha');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    expect(abrirFichaPdf(PIEZA)).toBe('descargado');
    expect(clickSpy).toHaveBeenCalled();

    expect(abrirFichaPdf(null, { nombre: 'SinId', contacto: {} })).toBe('descargado');

    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });
});
