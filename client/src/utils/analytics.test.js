import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getStoredConsent, storeConsent, initAnalytics, trackEvent } from './analytics';

describe('analytics', () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.__ga4Loaded;
    delete window.gtag;
    delete window.dataLayer;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('getStoredConsent devuelve null si no hay nada guardado o el JSON es inválido', () => {
    expect(getStoredConsent()).toBeNull();
    localStorage.setItem('nave5-cookie-consent', '{invalido');
    expect(getStoredConsent()).toBeNull();
  });

  it('storeConsent guarda la preferencia y no falla si localStorage lanza', () => {
    storeConsent(false);
    expect(getStoredConsent()?.analytics).toBe(false);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(() => storeConsent(true)).not.toThrow();
  });

  it('initAnalytics no carga nada sin MEASUREMENT_ID o si ya fue cargado', () => {
    initAnalytics();
    expect(window.__ga4Loaded).toBeUndefined();

    window.__ga4Loaded = true;
    initAnalytics();
    expect(window.gtag).toBeUndefined();
  });

  it('trackEvent llama a window.gtag cuando está disponible e ignora si no', () => {
    expect(() => trackEvent('view_item', { item_id: '1' })).not.toThrow();

    window.gtag = vi.fn();
    trackEvent('add_to_cart', { item_id: 'm1', modalidad: 'compra' });
    expect(window.gtag).toHaveBeenCalledWith('event', 'add_to_cart', {
      item_id: 'm1',
      modalidad: 'compra'
    });
  });
});
