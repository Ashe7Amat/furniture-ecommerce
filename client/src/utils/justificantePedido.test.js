import { describe, it, expect, vi, afterEach } from 'vitest';
import { generarHtmlJustificante, abrirJustificanteImprimible } from './justificantePedido';
import { BRAND } from '../theme/brand.config';

describe('justificantePedido', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generarHtmlJustificante incluye datos fiscales de la marca, pedido, artículos, subtotal, total, dirección y escapa XSS', () => {
    const html = generarHtmlJustificante({
      id: 'abcdef12-3456-7890',
      created_at: '2026-09-20T10:00:00Z',
      estado: 'enviado',
      direccion_envio: 'Calle Mayor <script>alert(1)</script>, 28001 Madrid',
      subtotal: 136,
      total: 136,
      items: [
        { nombre: 'Silla <img src=x onerror=alert(1)>', precio: 60, cantidad: 2, modalidad: 'compra' },
        { nombre: 'Mesa de roble', precio: 16, modalidad: 'alquiler' }
      ]
    });

    expect(html).toContain(BRAND.nombre);
    expect(html).toContain(BRAND.contacto.cif);
    expect(html).toContain(BRAND.contacto.direccion);
    expect(html).toContain('#ABCDEF12');
    expect(html).toContain('abcdef12-3456-7890');
    expect(html).toContain('20 de septiembre de 2026');
    expect(html).toContain('Enviado');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('Silla &lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('Mesa de roble (alquiler/día)');
    expect(html).toContain('Calle Mayor &lt;script&gt;alert(1)&lt;/script&gt;, 28001 Madrid');
    expect(html).toContain('136 €');
  });

  it('maneja pedidos incompletos, fechas inválidas, artículos sin precio y marca personalizada', () => {
    const html = generarHtmlJustificante(
      {
        id: null,
        created_at: 'fecha-invalida',
        estado: 'desconocido',
        items: [{ nombre: 'Lámpara', precio: null }]
      },
      { nombre: 'Tienda "Test" & Co', contacto: {} }
    );

    expect(html).toContain('Tienda &quot;Test&quot; &amp; Co');
    expect(html).toContain('#SIN-REF');
    expect(html).toContain('desconocido');
    expect(html).toContain('No especificada');
    expect(html).toContain('Lámpara');

    const htmlVacio = generarHtmlJustificante(null, null);
    expect(htmlVacio).toContain('No hay artículos detallados en este pedido.');
    expect(htmlVacio).toContain(BRAND.nombre);
  });

  it('calcula subtotal desde las líneas cuando no viene subtotal explícito y usa cliente_info.direccion', () => {
    const html = generarHtmlJustificante({
      id: '11223344',
      created_at: '2026-10-01T12:00:00Z',
      estado: 'entregado',
      cliente_info: { direccion: 'Av. Diagonal 100, Barcelona' },
      total: 90,
      items: [{ nombre: 'Banco', precio: 45, cantidad: 2 }]
    });

    expect(html).toContain('Av. Diagonal 100, Barcelona');
    expect(html).toContain('Entregado');
    expect(html).toContain('90 €');
  });

  it('abrirJustificanteImprimible abre ventana imprimible o descarga HTML si el popup está bloqueado', () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    const focus = vi.fn();
    const print = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus, print });

    expect(abrirJustificanteImprimible({ id: 'abcdef12' })).toBe('impreso');
    expect(doc.write).toHaveBeenCalled();
    expect(print).toHaveBeenCalled();

    vi.spyOn(window, 'open').mockReturnValue(null);
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:justificante');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    expect(abrirJustificanteImprimible({ id: 'abcdef12' })).toBe('descargado');
    expect(clickSpy).toHaveBeenCalled();
    expect(abrirJustificanteImprimible(null, null)).toBe('descargado');

    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });

  it('usa valores por defecto cuando faltan estado, nombre de artículo, total o subtotal', () => {
    const htmlSinTotal = generarHtmlJustificante({
      items: [{ precio: 25, cantidad: 2 }]
    });
    expect(htmlSinTotal).toContain('Procesando');
    expect(htmlSinTotal).toContain('Pieza');
    expect(htmlSinTotal).toContain('50 €');

    const htmlSinPrecios = generarHtmlJustificante({
      id: '9988',
      total: 40,
      items: [{ nombre: 'Porte', precio: null }]
    });
    expect(htmlSinPrecios).toContain('40 €');
  });
});
