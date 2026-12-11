import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getAdminNewsletter, exportarNewsletterCsv } from './api';
import { setAccessToken, limpiarTokens } from '../utils/authToken';
import { BRAND } from '../theme/brand.config';

const respuestaJson = (status, cuerpo) => ({
  ok: status < 400,
  status,
  json: async () => cuerpo
});

const respuestaCsv = ({ ok = true, disposicion = null } = {}) => ({
  ok,
  status: ok ? 200 : 500,
  headers: { get: (nombre) => (nombre === 'Content-Disposition' ? disposicion : null) },
  blob: async () => new Blob(['﻿id;email;created_at\r\n'], { type: 'text/csv' })
});

beforeEach(() => {
  limpiarTokens();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('API admin newsletter', () => {
  it('getAdminNewsletter pide /api/admin/newsletter con sesión y sin caché', async () => {
    setAccessToken('token-admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(respuestaJson(200, { total: 1, suscriptores: [{ id: 'n1', email: 'a@b.es' }] }))
    );

    const res = await getAdminNewsletter();

    expect(res).toEqual({ total: 1, suscriptores: [{ id: 'n1', email: 'a@b.es' }] });
    expect(fetch.mock.calls[0][0]).toMatch(/\/admin\/newsletter$/);
    expect(fetch.mock.calls[0][1]).toEqual({
      cache: 'no-store',
      headers: { Authorization: 'Bearer token-admin' }
    });
  });

  it('getAdminNewsletter devuelve null si el servidor falla', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaJson(500, { error: 'boom' })));
    expect(await getAdminNewsletter()).toBeNull();
  });

  it('exportarNewsletterCsv descarga el CSV de /api/admin/newsletter/csv', async () => {
    setAccessToken('token-admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        respuestaCsv({ disposicion: `attachment; filename="newsletter-${BRAND.idInterno}-2026-12-10.csv"` })
      )
    );

    const res = await exportarNewsletterCsv();

    expect(fetch.mock.calls[0][0]).toMatch(/\/admin\/newsletter\/csv$/);
    expect(res.nombreArchivo).toBe(`newsletter-${BRAND.idInterno}-2026-12-10.csv`);
    expect(res.blob).toBeInstanceOf(Blob);
  });

  it('exportarNewsletterCsv devuelve null si falla', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaCsv({ ok: false })));
    expect(await exportarNewsletterCsv()).toBeNull();
  });
});
