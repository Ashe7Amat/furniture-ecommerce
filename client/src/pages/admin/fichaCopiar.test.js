import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatearFichaParaCopiar, formatearFichasEnLote, copiarTextoPortapapeles } from './fichaCopiar';
import { BRAND } from '../../theme/brand.config';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fichaCopiar — formatearFichaParaCopiar', () => {
  it('formatea nombre, referencia, medidas, precios de venta y alquiler y URL con slug', () => {
    const texto = formatearFichaParaCopiar({
      id: '123e4567-e89b-12d3-a456-426614174000',
      nombre: 'Silla Tolix Verde',
      referencia: 'NAV-SIL-001',
      medidas: '45 x 45 x 85 cm',
      precio_venta: 180,
      precio_alquiler_dia: 25,
      descripcion: 'Acero lacado original.'
    });

    expect(texto).toBe(
      [
        'Silla Tolix Verde (Ref. NAV-SIL-001)',
        'Medidas: 45 x 45 x 85 cm',
        'Precio: 180 €',
        'Alquiler: 25 €/día',
        `${BRAND.web}/mueble/silla-tolix-verde-123e4567-e89b-12d3-a456-426614174000`
      ].join('\n')
    );
  });

  it('extrae medidas de la descripción si falta el campo medidas y omite precios nulos o cero', () => {
    const texto = formatearFichaParaCopiar({
      id: 'm2',
      nombre: 'Mesa Roble',
      referencia: null,
      medidas: '',
      descripcion: 'Mesa de comedor 180 x 90 x 76 cm restaurada.',
      precio_venta: 0,
      precio_alquiler_dia: null
    });

    expect(texto).toBe(
      [
        'Mesa Roble',
        'Medidas: 180 x 90 x 76 cm',
        `${BRAND.web}/mueble/mesa-roble-m2`
      ].join('\n')
    );
  });

  it('omite medidas cuando no existen en campo ni en descripción y maneja entradas vacías', () => {
    expect(formatearFichaParaCopiar(null)).toBe('');
    expect(formatearFichaParaCopiar(undefined)).toBe('');

    const soloRef = formatearFichaParaCopiar({
      id: 'm9',
      nombre: '',
      referencia: 'NAV-OBJ-009',
      descripcion: 'Sin medidas conocidas.'
    });
    expect(soloRef).toBe(`Ref. NAV-OBJ-009\n${BRAND.web}/mueble/m9`);

    const sinId = formatearFichaParaCopiar({ nombre: 'Pieza sin id' });
    expect(sinId).toBe(`Pieza sin id\n${BRAND.web}`);
  });
});

describe('fichaCopiar — formatearFichasEnLote', () => {
  it('devuelve cadena vacía si no hay muebles válidos', () => {
    expect(formatearFichasEnLote()).toBe('');
    expect(formatearFichasEnLote([])).toBe('');
    expect(formatearFichasEnLote(null)).toBe('');
    expect(formatearFichasEnLote([null, undefined])).toBe('');
  });

  it('une múltiples fichas formateadas con separador ---', () => {
    const m1 = { id: 'm1', nombre: 'Silla Tolix', referencia: 'NAV-SIL-001', precio_venta: 180 };
    const m2 = { id: 'm2', nombre: 'Mesa Roble', medidas: '180 x 90 x 76 cm' };

    expect(formatearFichasEnLote([m1])).toBe(formatearFichaParaCopiar(m1));
    expect(formatearFichasEnLote([m1, null, m2])).toBe(
      `${formatearFichaParaCopiar(m1)}\n\n---\n\n${formatearFichaParaCopiar(m2)}`
    );
  });
});

describe('fichaCopiar — copiarTextoPortapapeles', () => {
  it('devuelve false si el texto está vacío', async () => {
    expect(await copiarTextoPortapapeles('')).toBe(false);
    expect(await copiarTextoPortapapeles(null)).toBe(false);
  });

  it('usa navigator.clipboard.writeText cuando está disponible', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const ok = await copiarTextoPortapapeles('Ficha prueba');
    expect(ok).toBe(true);
    expect(writeText).toHaveBeenCalledWith('Ficha prueba');
  });

  it('usa fallback de textarea + execCommand cuando clipboard falla o no existe', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const execMock = vi.fn().mockReturnValue(true);
    document.execCommand = execMock;

    const ok = await copiarTextoPortapapeles('Texto fallback');
    expect(ok).toBe(true);
    expect(execMock).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('devuelve false si clipboard y execCommand fallan', async () => {
    vi.stubGlobal('navigator', {});
    document.execCommand = vi.fn(() => {
      throw new Error('unsupported');
    });

    const ok = await copiarTextoPortapapeles('Texto fallo');
    expect(ok).toBe(false);
    expect(document.querySelector('textarea')).toBeNull();
  });
});
