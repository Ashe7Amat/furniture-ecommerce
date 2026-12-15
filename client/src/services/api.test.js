import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getMuebles, getCategorias, updateMueble, marcarCatalogoCambiado } from './api';
import { setAccessToken, limpiarTokens } from '../utils/authToken';
import { BRAND } from '../theme/brand.config';

// fetch se sustituye por un doble: estos tests comprueban QUÉ se pide y CÓMO, no la red.
const respuestaOk = (cuerpo = []) => ({ ok: true, json: async () => cuerpo });

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaOk()));
  localStorage.clear();
  limpiarTokens();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lecturas del catálogo: con caché para el público, "frescas" para el panel', () => {
  it.each([
    ['getMuebles', getMuebles, /\/muebles$/],
    ['getCategorias', getCategorias, /\/categorias$/]
  ])('%s() sin opciones hace un fetch normal: solo la URL, sin cabeceras ni modo de caché', async (_nombre, lectura, ruta) => {
    await lectura();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toHaveLength(1);
    expect(fetch.mock.calls[0][0]).toMatch(ruta);
  });

  it('getMuebles({ limit }) pide solo los N más recientes, también con un fetch normal', async () => {
    await getMuebles({ limit: 4 });

    expect(fetch.mock.calls[0]).toHaveLength(1);
    expect(fetch.mock.calls[0][0]).toMatch(/\/muebles\?limit=4$/);
  });

  // CAMBIADO CON A5 (2 oct 2026): antes iba a /muebles, la ruta pública, con la sesión solo para
  // saltarse la CDN. Ahora el panel lee su inventario de la ruta de administración, que trae la
  // referencia de cada mueble y siempre los precios reales (mismo patrón que getCategorias).
  it('getMuebles({ fresco: true }) pide el inventario a la ruta de administración, con sesión y sin caché', async () => {
    setAccessToken('token-del-admin'); // desde el bloque 3b, el access token vive en memoria

    await getMuebles({ fresco: true });

    expect(fetch.mock.calls[0][0]).toMatch(/\/admin\/muebles$/);
    expect(fetch.mock.calls[0][1]).toEqual({
      cache: 'no-store',
      headers: { Authorization: 'Bearer token-del-admin' }
    });
  });

  // CAMBIADO CON H26 (29 sep 2026): antes iba a /categorias, igual que getMuebles. Las estadísticas
  // de cada categoría ya no salen en la ruta pública; el panel (el único que usa `fresco`) las pide
  // a la de administración, con sesión y sin caché.
  it('getCategorias({ fresco: true }) pide las categorías con estadísticas a la ruta de administración, con sesión y sin caché', async () => {
    setAccessToken('token-del-admin');

    await getCategorias({ fresco: true });

    expect(fetch.mock.calls[0][0]).toMatch(/\/admin\/categorias\/con-stats$/);
    expect(fetch.mock.calls[0][1]).toEqual({
      cache: 'no-store',
      headers: { Authorization: 'Bearer token-del-admin' }
    });
  });

  it('sin token guardado, { fresco: true } sigue saltándose la caché del navegador (sin cabecera Authorization)', async () => {
    // Hoy el panel siempre tiene sesión, pero si algún día se usa `fresco` sin ella, no-store se
    // mantiene (y la ruta de administración responderá 401).
    await getMuebles({ fresco: true });

    expect(fetch.mock.calls[0][1]).toEqual({ cache: 'no-store', headers: {} });
  });

  it('con una sesión de antes del bloque 3b (token de 7 días en kaveToken), { fresco: true } usa ese token', async () => {
    localStorage.setItem('kaveToken', 'token-antiguo');

    await getMuebles({ fresco: true });

    expect(fetch.mock.calls[0][1]).toEqual({
      cache: 'no-store',
      headers: { Authorization: 'Bearer token-antiguo' }
    });
  });

  // CAMBIADO CON A5: con `fresco`, el panel lee siempre el inventario entero; `limit` no se usa.
  it('getMuebles({ fresco, limit }) ignora el límite: el panel lee el inventario entero', async () => {
    setAccessToken('tk');

    await getMuebles({ fresco: true, limit: 4 });

    expect(fetch.mock.calls[0][0]).toMatch(/\/admin\/muebles$/);
    expect(fetch.mock.calls[0][1]).toEqual({ cache: 'no-store', headers: { Authorization: 'Bearer tk' } });
  });

  it.each([
    ['getMuebles', getMuebles],
    ['getCategorias', getCategorias]
  ])('%s sigue devolviendo [] si la petición falla, también en modo fresco (contrato C, H12)', async (_nombre, lectura) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockRejectedValue(new Error('sin red'));

    expect(await lectura()).toEqual([]);
    expect(await lectura({ fresco: true })).toEqual([]);
  });
});

describe('getAjustesHome: lectura de portada sin caché', () => {
  it('hace fetch a /ajustes/home con cache: no-store para evitar caché del navegador o CDN', async () => {
    const mockAjustes = { hero_imagenes: [], productos_destacados: ['m1'] };
    fetch.mockResolvedValueOnce(respuestaOk(mockAjustes));

    const { getAjustesHome } = await import('./api');
    const resultado = await getAjustesHome();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toMatch(/\/ajustes\/home$/);
    expect(fetch.mock.calls[0][1]).toEqual({ cache: 'no-store' });
    expect(resultado).toEqual(mockAjustes);
  });

  it('devuelve null y captura el error si la petición falla', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockRejectedValueOnce(new Error('Fallo de red'));

    const { getAjustesHome } = await import('./api');
    const resultado = await getAjustesHome();

    expect(resultado).toBeNull();
  });
});


describe('tras tocar el catálogo desde este navegador, la lectura pública viene fresca', () => {
  it('después de marcarCatalogoCambiado, getMuebles salta la caché del navegador y de la CDN', async () => {
    marcarCatalogoCambiado();
    await getMuebles({ limit: 4 });

    expect(fetch.mock.calls[0][0]).toMatch(/\/muebles\?limit=4&v=\d+$/);
    expect(fetch.mock.calls[0][1]).toEqual({ cache: 'no-store' });
  });

  it('un updateMueble que va bien deja la marca; uno que falla, no', async () => {
    setAccessToken('token-admin');
    fetch.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ error: 'fallo' }) });
    await updateMueble('m1', { estado: 'vendido' });
    await getMuebles();
    expect(fetch.mock.calls.at(-1)).toHaveLength(1);

    fetch.mockResolvedValueOnce(respuestaOk({ id: 'm1' }));
    await updateMueble('m1', { estado: 'vendido' });
    await getMuebles();
    expect(fetch.mock.calls.at(-1)[0]).toMatch(/\/muebles\?v=\d+$/);
  });

  it('pasados 10 minutos la marca caduca y se vuelve a la caché normal', async () => {
    localStorage.setItem(`${BRAND.idInterno}_catalogo_cambiado`, String(Date.now() - 11 * 60 * 1000));
    await getMuebles();
    expect(fetch.mock.calls[0]).toHaveLength(1);
    expect(fetch.mock.calls[0][0]).toMatch(/\/muebles$/);
  });
});
