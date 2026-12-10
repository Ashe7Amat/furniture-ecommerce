import { describe, it, expect, vi, afterEach } from 'vitest';
import { urlWhatsappPieza, compartirPieza } from './compartir';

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
});
