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

  it('modo estudio: muestra nombreProyecto, oculta precios si ocultarPrecios es true y renderiza notas escapadas', () => {
    const html = generarHtmlDossier(
      [
        { id: 'm1', nombre: 'Sofá Chester', precio_venta: 950, imagenes: [] },
        { id: 'm2', nombre: 'Lámpara latón', precio_alquiler_dia: 20, imagenes: [] }
      ],
      undefined,
      {
        ocultarPrecios: true,
        nombreProyecto: 'Rodaje "Otoño" <script>',
        notas: {
          m1: 'Salón escena 2 <img src=x onerror=alert(1)>',
          m2: '   '
        }
      }
    );

    expect(html).toContain('Proyecto: Rodaje &quot;Otoño&quot; &lt;script&gt;');
    expect(html).not.toContain('class="precio"');
    expect(html).not.toContain('950 €');
    expect(html).not.toContain('20 €/día');
    expect(html).toContain('<strong>Nota:</strong> Salón escena 2 &lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
  });

  it('abrirDossierImprimible reenvía las opciones de modo estudio al HTML generado', () => {
    const doc = { open: vi.fn(), write: vi.fn(), close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, focus: vi.fn(), print: vi.fn() });

    const res = abrirDossierImprimible(
      [{ id: 'm1', nombre: 'Silla', precio_venta: 100 }],
      null,
      { ocultarPrecios: true, nombreProyecto: 'Estudio Norte', notas: { m1: 'Recibidor' } }
    );

    expect(res).toBe('impreso');
    const htmlEscrito = doc.write.mock.calls[0][0];
    expect(htmlEscrito).toContain('Proyecto: Estudio Norte');
    expect(htmlEscrito).toContain('<strong>Nota:</strong> Recibidor');
    expect(htmlEscrito).not.toContain('100 €');
  });

  it('tolera opciones nulas, piezas nulas/sin nombre y marca sin idInterno en descarga fallback', () => {
    const html = generarHtmlDossier([null, { id: 'x1' }], undefined, null);
    expect(html).toContain('<h2>Pieza</h2>');

    const htmlNotasInvalidas = generarHtmlDossier([{ id: 'x1', nombre: 'Mesa' }], undefined, { notas: 'no-obj', nombreProyecto: 123 });
    expect(htmlNotasInvalidas).not.toContain('Nota:');
    expect(htmlNotasInvalidas).not.toContain('Proyecto:');

    vi.spyOn(window, 'open').mockReturnValue(null);
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:dossier2');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    expect(abrirDossierImprimible([{ nombre: 'Silla' }], { nombre: 'Otra', contacto: {} })).toBe('descargado');

    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });
});
