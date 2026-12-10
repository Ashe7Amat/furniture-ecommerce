import { describe, it, expect, vi, afterEach } from 'vitest';
import { generarHtmlDossier, abrirDossierImprimible } from './dossierSeleccion';

describe('dossierSeleccion', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generarHtmlDossier escapa HTML y muestra datos, medidas y precios de cada pieza', () => {
    const html = generarHtmlDossier([
      {
        nombre: 'Mesa <script>alert(1)</script>',
        referencia: 'NAV-MES-001',
        categoria: 'Mesas',
        precio_venta: 450,
        medidas: '180 x 90 x 75 cm',
        material: 'Roble macizo',
        imagenes: ['https://img.test/mesa.jpg']
      },
      {
        nombre: 'Lámpara',
        imagenes: ['javascript:alert(1)']
      }
    ]);

    expect(html).not.toContain('<script>');
    expect(html).toContain('Mesa &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Ref. NAV-MES-001');
    expect(html).toContain('180 x 90 x 75 cm');
    expect(html).toContain('Roble macizo');
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).toContain('Sin foto');

    const htmlVacio = generarHtmlDossier(null, { nombre: 'Marca "Test" & Co', eslogan: '', contacto: {} });
    expect(htmlVacio).toContain('Marca &quot;Test&quot; &amp; Co');
    expect(htmlVacio).toContain('<main class="grid"></main>');
  });

  it('abrirDossierImprimible abre ventana imprimible o descarga HTML si el popup está bloqueado', () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    const focus = vi.fn();
    const print = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus, print });

    expect(abrirDossierImprimible([{ nombre: 'Silla' }])).toBe('impreso');
    expect(doc.write).toHaveBeenCalled();
    expect(print).toHaveBeenCalled();

    vi.spyOn(window, 'open').mockReturnValue(null);
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:dossier');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    expect(abrirDossierImprimible([{ nombre: 'Silla' }])).toBe('descargado');
    expect(clickSpy).toHaveBeenCalled();

    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });
});
