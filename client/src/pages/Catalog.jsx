import { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { useCatalogView } from '../utils/useCatalogView';
import { getMuebles, getCategorias } from '../services/api';
import ProductCard from '../components/ProductCard';
import ProductsTable from '../components/ProductsTable';
import CatalogViewToggle from '../components/CatalogViewToggle';
import ProductSkeleton from '../components/ProductSkeleton';
import CategorySlider from '../components/CategorySlider';
import FiltrosActivosChips from '../components/FiltrosActivosChips';
import VistosRecientemente from '../components/VistosRecientemente';
import { FavoritesContext } from '../context/FavoritesContext';
import { ToastContext } from '../context/ToastContext';
import { useIdioma } from '../context/LanguageContext';
import { traducirCategoria, traducirCampoMueble } from '../i18n/traducciones';
import { tienePrecio } from '../utils/format';
import { compararPorReferencia, SENTIDO_ASC, SENTIDO_DESC } from '../utils/ordenarPorReferencia';
import { parsearSeleccionUrl, construirUrlSeleccion } from '../utils/seleccionUrl';
import { parsearDimensiones } from '../utils/parsearDimensiones';
import { abrirDossierImprimible } from '../utils/dossierSeleccion';
import { urlWhatsappSeleccion } from '../utils/compartir';
import PresupuestoRodajeModal from '../components/PresupuestoRodajeModal';
import '../styles/Catalog.css';
import { BRAND } from '../theme/brand.config';

// Array estable para cuando el contexto de favoritos aún no está listo: un `[]` literal
// dentro del componente sería una referencia nueva en cada render, lo que haría que el
// useMemo de abajo se recalculase de más (React compara las dependencias por referencia).
const SIN_FAVORITOS = [];

// Los órdenes del selector "Ordenar por". "recomendados" es el orden en que llegan de la API y el
// de por defecto. Los de precio solo se ofrecen si hay precios (ver ordenPorPrecio, más abajo).
const ORDEN_POR_DEFECTO = 'recomendados';
const ORDENES_PRECIO = ['menor', 'mayor'];
const ORDENES = [ORDEN_POR_DEFECTO, 'recientes', 'referencia_asc', 'referencia_desc', ...ORDENES_PRECIO];
export const POR_PAGINA = 24;

const normalizarTexto = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const extraerOpciones = (lista, campo) => {
  const mapa = new Map();
  for (const item of lista) {
    const bruto = typeof item?.[campo] === 'string' ? item[campo].trim() : '';
    if (!bruto) continue;
    const clave = normalizarTexto(bruto);
    if (!mapa.has(clave)) mapa.set(clave, bruto);
  }
  return [...mapa.values()].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
};

export default function Catalog() {
  const { lang, t } = useIdioma();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoriaUrl = searchParams.get('categoria');
  const showFavorites = searchParams.get('favorites') === 'true';
  const qUrl = searchParams.get('q') || '';
  const materialUrl = searchParams.get('material') || '';
  const epocaUrl = searchParams.get('epoca') || '';
  const soloDisponibles = searchParams.get('disponible') === '1';
  const modalidadUrl = searchParams.get('modalidad');
  const modalidadFiltro = modalidadUrl === 'compra' || modalidadUrl === 'alquiler' ? modalidadUrl : '';
  const precioMaxUrl = searchParams.get('precioMax') || '';
  const anchoMaxUrl = searchParams.get('anchoMax') || '';
  // El orden va en la URL (?orden=referencia_asc), como la categoría: sobrevive a recargar la
  // página y el enlace se puede compartir tal cual. Un valor que no conocemos (un enlace viejo o
  // mal copiado) se trata como "recomendados" en vez de dejar el selector en blanco.
  const ordenUrl = searchParams.get('orden');
  const ordenPedido = ORDENES.includes(ordenUrl) ? ordenUrl : ORDEN_POR_DEFECTO;
  const seleccionParam = searchParams.get('seleccion') || '';
  const seleccionIds = useMemo(() => parsearSeleccionUrl(seleccionParam), [seleccionParam]);
  const haySeleccion = seleccionIds.length > 0;

  // 🛡️ Extraemos favorites de forma segura por si el contexto está vacío al cargar
  const context = useContext(FavoritesContext);
  const favorites = context ? context.favorites : SIN_FAVORITOS;
  const toastCtx = useContext(ToastContext);

  const [todosLosMuebles, setTodosLosMuebles] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [vista, setVista] = useCatalogView();
  const [presupuestoAbierto, setPresupuestoAbierto] = useState(false);
  const [sinPrecios, setSinPrecios] = useState(false);

  const materialActivo = Boolean(materialUrl.trim());
  const epocaActivo = Boolean(epocaUrl.trim());
  const modalidadActivo = Boolean(modalidadFiltro);
  const precioMaxActivo = precioMaxUrl !== '' && Number.isFinite(Number(precioMaxUrl)) && Number(precioMaxUrl) > 0;
  const anchoMaxActivo = anchoMaxUrl !== '' && Number.isFinite(Number(anchoMaxUrl)) && Number(anchoMaxUrl) > 0;
  const disponibleActivo = Boolean(soloDisponibles);
  const filtrosAvanzadosActivos =
    Number(materialActivo) +
    Number(epocaActivo) +
    Number(modalidadActivo) +
    Number(precioMaxActivo) +
    Number(anchoMaxActivo) +
    Number(disponibleActivo);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(() => filtrosAvanzadosActivos > 0);
  const prevFiltrosRef = useRef([
    materialActivo,
    epocaActivo,
    modalidadActivo,
    precioMaxActivo,
    anchoMaxActivo,
    disponibleActivo
  ]);

  useEffect(() => {
    const actuales = [
      materialActivo,
      epocaActivo,
      modalidadActivo,
      precioMaxActivo,
      anchoMaxActivo,
      disponibleActivo
    ];
    const previos = prevFiltrosRef.current;
    const hayNuevoActivo = actuales.some((activo, idx) => activo && !previos[idx]);
    prevFiltrosRef.current = actuales;
    if (hayNuevoActivo) {
      setFiltrosAbiertos(true);
    }
  }, [materialActivo, epocaActivo, modalidadActivo, precioMaxActivo, anchoMaxActivo, disponibleActivo]);

  // 1. Cargar datos usando el servicio centralizado (nunca fetch manual)
  useEffect(() => {
    const fetchDatos = async () => {
      try {
        setLoading(true); // Aseguramos que salgan los skeletons al cargar
        const [mueblesData, categoriasData] = await Promise.all([
          getMuebles(),
          getCategorias()
        ]);
        setTodosLosMuebles(Array.isArray(mueblesData) ? mueblesData : []);
        setCategorias(Array.isArray(categoriasData) ? categoriasData : []);
      } catch (error) {
        console.error('Error cargando muebles:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDatos();
  }, []);

  // Fase C: con los precios ocultos (MOSTRAR_PRECIOS) todas las piezas llegan sin precio, y ordenar
  // por precio no haría nada. El selector "Ordenar por" sale siempre (por referencia se puede ordenar
  // con o sin precios), pero las dos opciones de precio solo si hay precios. Se decide con el catálogo
  // entero que se ha cargado, no con lo filtrado, para que esas opciones no aparezcan y desaparezcan
  // al cambiar de categoría. Mientras carga se dejan.
  const hayPrecios = useMemo(() => todosLosMuebles.some(tienePrecio), [todosLosMuebles]);
  const hayMedidas = useMemo(
    () => todosLosMuebles.some((m) => (parsearDimensiones(m?.medidas, m?.descripcion)?.ancho ?? null) !== null),
    [todosLosMuebles]
  );
  const hayVenta = useMemo(() => todosLosMuebles.some((m) => Number(m.precio_venta) > 0), [todosLosMuebles]);
  const hayAlquiler = useMemo(() => todosLosMuebles.some((m) => Number(m.precio_alquiler_dia) > 0), [todosLosMuebles]);
  const materialesDisponibles = useMemo(() => extraerOpciones(todosLosMuebles, 'material'), [todosLosMuebles]);
  const epocasDisponibles = useMemo(() => extraerOpciones(todosLosMuebles, 'epoca'), [todosLosMuebles]);
  const materialSeleccionado = useMemo(
    () => materialesDisponibles.find((op) => normalizarTexto(op) === normalizarTexto(materialUrl)) || materialUrl,
    [materialesDisponibles, materialUrl]
  );
  const epocaSeleccionada = useMemo(
    () => epocasDisponibles.find((op) => normalizarTexto(op) === normalizarTexto(epocaUrl)) || epocaUrl,
    [epocasDisponibles, epocaUrl]
  );
  const ordenPorPrecio = loading || hayPrecios;
  // El orden que se aplica de verdad: uno de precio sin precios (p. ej. un enlace con ?orden=menor
  // cuando los precios están ocultos) se comporta como "recomendados", y así lo enseña el selector.
  const orden = !ordenPorPrecio && ORDENES_PRECIO.includes(ordenPedido) ? ORDEN_POR_DEFECTO : ordenPedido;

  useEffect(() => {
    setVisibles(POR_PAGINA);
  }, [categoriaUrl, showFavorites, qUrl, materialUrl, epocaUrl, soloDisponibles, modalidadFiltro, precioMaxUrl, anchoMaxUrl, orden, seleccionParam]);

  // 2. Filtrar y ordenar — NUNCA muta todosLosMuebles. Con useMemo en vez de un
  // useEffect+setState aparte: se recalcula solo cuando algo relevante cambia, sin
  // provocar un re-render extra de por medio.
  const mueblesFiltrados = useMemo(() => {
    let resultado = [...todosLosMuebles];

    // Filtro: favoritos tiene prioridad (Blindado contra arrays de objetos)
    if (showFavorites) {
      resultado = resultado.filter(m =>
        favorites.some(fav => fav === m.id || fav.id === m.id)
      );
    }
    // Filtro: selección compartida (?seleccion=id1,id2,...)
    else if (haySeleccion) {
      const idsPermitidos = new Set(seleccionIds);
      resultado = resultado.filter(m => idsPermitidos.has(m.id));
    }
    // Filtro: Categoría (admite tanto una categoría específica como una general,
    // en cuyo caso se incluyen los productos de todas sus categorías hijas)
    if (!showFavorites && categoriaUrl) {
      const catObjetivo = categorias.find(c => c.nombre.toLowerCase() === categoriaUrl.toLowerCase());
      const esGeneral = catObjetivo && !catObjetivo.categoria_padre_id;

      const nombresPermitidos = esGeneral
        ? categorias
            .filter(c => c.categoria_padre_id === catObjetivo.id)
            .map(c => c.nombre.toLowerCase())
        : [categoriaUrl.toLowerCase()];

      resultado = resultado.filter(m =>
        m.categoria && nombresPermitidos.includes(m.categoria.toLowerCase())
      );
    }

    // Filtro: Búsqueda por texto (nombre, categoría, referencia, descripción)
    const termino = normalizarTexto(qUrl.trim());
    if (termino) {
      resultado = resultado.filter(m =>
        normalizarTexto(m.nombre).includes(termino) ||
        normalizarTexto(traducirCampoMueble(m, 'nombre', lang)).includes(termino) ||
        normalizarTexto(m.categoria).includes(termino) ||
        normalizarTexto(traducirCampoMueble(m, 'categoria', lang)).includes(termino) ||
        normalizarTexto(m.referencia).includes(termino) ||
        normalizarTexto(m.descripcion).includes(termino) ||
        normalizarTexto(traducirCampoMueble(m, 'descripcion', lang)).includes(termino)
      );
    }

    // Filtro: Material
    if (materialUrl.trim()) {
      const matBuscado = normalizarTexto(materialUrl.trim());
      resultado = resultado.filter((m) => normalizarTexto(m.material?.trim()) === matBuscado);
    }

    // Filtro: Época
    if (epocaUrl.trim()) {
      const epocaBuscada = normalizarTexto(epocaUrl.trim());
      resultado = resultado.filter((m) => normalizarTexto(m.epoca?.trim()) === epocaBuscada);
    }

    // Filtro: Disponible
    if (soloDisponibles) {
      resultado = resultado.filter(m => m.estado !== 'vendido' && m.estado !== 'alquilado');
    }

    // Filtro: Modalidad (venta o alquiler) cuando existen precios
    if (modalidadFiltro === 'compra') {
      resultado = resultado.filter(m => Number(m.precio_venta) > 0);
    } else if (modalidadFiltro === 'alquiler') {
      resultado = resultado.filter(m => Number(m.precio_alquiler_dia) > 0);
    }

    // Filtro: Precio máximo (cuando hay precios publicados)
    const maxPrecio = Number(precioMaxUrl);
    if (hayPrecios && precioMaxUrl !== '' && Number.isFinite(maxPrecio) && maxPrecio > 0) {
      resultado = resultado.filter(m => {
        const pv = Number(m.precio_venta);
        const pa = Number(m.precio_alquiler_dia);
        if (modalidadFiltro === 'alquiler') return pa > 0 && pa <= maxPrecio;
        if (pv > 0) return pv <= maxPrecio;
        return pa > 0 && pa <= maxPrecio;
      });
    }

    // Filtro: Ancho máximo en cm (cuando hay piezas con medidas parseables)
    const maxAncho = Number(anchoMaxUrl);
    if (anchoMaxUrl !== '' && Number.isFinite(maxAncho) && maxAncho > 0) {
      resultado = resultado.filter((m) => {
        const ancho = parsearDimensiones(m?.medidas, m?.descripcion)?.ancho ?? null;
        return ancho !== null && ancho <= maxAncho;
      });
    }

    // Ordenación. `orden` ya viene corregido: si es de precio, es que hay precios que ordenar (ver
    // ordenPorPrecio). Por referencia, la misma comparación que la pestaña Inventario del panel:
    // orden natural (NAV-SIL-002 antes que NAV-SIL-010) y las piezas sin referencia al final, en
    // los dos sentidos. "recomendados" deja el orden de la API. Se ordena `resultado`, que ya es
    // una copia: todosLosMuebles no se toca. Vale para las dos vistas (tarjetas y tabla), que
    // pintan las dos mueblesFiltrados.
    if (orden === 'menor') {
      resultado.sort((a, b) => a.precio_venta - b.precio_venta);
    } else if (orden === 'mayor') {
      resultado.sort((a, b) => b.precio_venta - a.precio_venta);
    } else if (orden === 'recientes') {
      resultado.sort((a, b) => {
        const tsA = Date.parse(a?.created_at);
        const tsB = Date.parse(b?.created_at);
        const validA = Number.isFinite(tsA);
        const validB = Number.isFinite(tsB);
        if (validA && validB) return tsB - tsA;
        if (validA) return -1;
        if (validB) return 1;
        return 0;
      });
    } else if (orden === 'referencia_asc') {
      resultado.sort((a, b) => compararPorReferencia(a, b, SENTIDO_ASC));
    } else if (orden === 'referencia_desc') {
      resultado.sort((a, b) => compararPorReferencia(a, b, SENTIDO_DESC));
    }

    return resultado;
  }, [todosLosMuebles, categorias, categoriaUrl, showFavorites, favorites, orden, soloDisponibles, qUrl, materialUrl, epocaUrl, modalidadFiltro, precioMaxUrl, anchoMaxUrl, hayPrecios, haySeleccion, seleccionIds, lang]);

  const mueblesVisibles = useMemo(
    () => mueblesFiltrados.slice(0, visibles),
    [mueblesFiltrados, visibles]
  );

  const actualizarParametro = (clave, valor) => {
    const newParams = new URLSearchParams(searchParams);
    if (valor) {
      newParams.set(clave, valor);
    } else {
      newParams.delete(clave);
    }
    setSearchParams(newParams);
  };

  // ⚡ Función limpia para el botón de "Ver todo". Vaciar la URL quita también el orden (?orden=),
  // que vuelve así a "recomendados".
  const limpiarFiltros = () => {
    setSearchParams({});
  };

  const handleCategoryChange = (e) => {
    actualizarParametro('categoria', e.target.value);
  };

  // Como handleCategoryChange: parte de la URL que hay, para no perder la categoría ni los
  // favoritos. "recomendados" es el orden por defecto y no se escribe (la URL queda limpia).
  const handleOrdenChange = (e) => {
    const val = e.target.value;
    actualizarParametro('orden', val && val !== ORDEN_POR_DEFECTO ? val : '');
  };

  const handleCopiarSeleccion = async () => {
    const url = construirUrlSeleccion(mueblesFiltrados);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        toastCtx?.showToast?.(t('catalog.enlaceSeleccionCopiado'), 'success');
      } else {
        toastCtx?.showToast?.(t('profile.enlaceNoCopiado'), 'warning');
      }
    } catch {
      toastCtx?.showToast?.(t('profile.enlaceNoCopiado'), 'warning');
    }
  };

  const categoriaTraducida = categoriaUrl ? traducirCategoria(categoriaUrl, lang) : '';

  const tituloPagina = showFavorites
    ? t('catalog.seoTitleFavoritos')
    : (categoriaTraducida ? t('catalog.seoTitleCategoria', { categoria: categoriaTraducida }) : t('catalog.seoTitle'));

  const jsonLdCatalog = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': [
      {
        '@type': 'ListItem',
        'position': 1,
        'name': t('product.inicio'),
        'item': `${BRAND.web}/`
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': t('catalog.seoTitle'),
        'item': `${BRAND.web}/catalogo`
      },
      ...(categoriaUrl ? [{
        '@type': 'ListItem',
        'position': 3,
        'name': categoriaTraducida,
        'item': `${BRAND.web}/catalogo?categoria=${encodeURIComponent(categoriaUrl)}`
      }] : [])
    ]
  };

  return (
    <div className="catalog-container">
      <Seo
        title={tituloPagina}
        description={
          categoriaUrl && !showFavorites
            ? t('catalog.seoDescCategoria', { categoria: categoriaTraducida })
            : t('catalog.seoDesc')
        }
        url={categoriaUrl ? `/catalogo?categoria=${encodeURIComponent(categoriaUrl)}` : '/catalogo'}
        // Cada categoría es su propia página (antes todas decían ser /catalogo). El orden (?orden=)
        // no cambia las piezas, así que no entra. Los favoritos son de cada visitante: no se indexan.
        canonical={
          showFavorites || haySeleccion
            ? undefined
            : categoriaUrl
              ? `/catalogo?categoria=${encodeURIComponent(categoriaUrl)}`
              : '/catalogo'
        }
        noindex={showFavorites || haySeleccion}
        jsonLd={jsonLdCatalog}
      />
      {/* CABECERA EDITORIAL COMPACTA */}
      <header className="catalog-header">
        <div className="catalog-header-top">
          <div className="catalog-header-main">
            <span className="catalog-eyebrow">
              {showFavorites ? t('catalog.eyebrowFavoritos') : (categoriaUrl ? t('catalog.eyebrowCategoria') : t('catalog.eyebrowCatalogo'))}
            </span>
            <h1 className="catalog-title">
              {showFavorites ? t('catalog.tituloFavoritos') : (categoriaTraducida || t('catalog.tituloCompleta'))}
            </h1>
            <p className="catalog-subtitle">
              {showFavorites
                ? t('catalog.descFavoritos')
                : categoriaUrl
                  ? t('catalog.descCategoria', { categoria: categoriaTraducida.toLowerCase() })
                  : t('catalog.descCompleta')}
            </p>
          </div>
          <div className="catalog-header-meta">
            {!loading && (
              <span className="catalog-header-count">
                {mueblesFiltrados.length}{' '}
                {mueblesFiltrados.length === 1 ? t('catalog.pieza') : t('catalog.piezas')}
              </span>
            )}
            {categoriaUrl && !showFavorites && (
              <button
                type="button"
                className="catalog-clear-filter"
                onClick={limpiarFiltros}
              >
                {t('catalog.verTodaColeccion')}
              </button>
            )}
          </div>
        </div>
      </header>

      {!showFavorites && <CategorySlider />}

      {showFavorites && !loading && mueblesFiltrados.length > 0 && (
        <section
          className="catalog-favorites-toolbar"
          aria-label={t('catalog.favoritosSeleccionLabel', { count: mueblesFiltrados.length })}
        >
          <div className="catalog-favorites-toolbar-head">
            <span className="catalog-seleccion-eyebrow">{t('catalog.eyebrowFavoritos')}</span>
            <p className="catalog-seleccion-count">
              {t('catalog.favoritosSeleccionLabel', { count: mueblesFiltrados.length })}
            </p>
          </div>
          <div className="catalog-favorites-toolbar-controls">
            <label className="catalog-favorites-hide-prices">
              <input
                type="checkbox"
                checked={sinPrecios}
                onChange={(e) => setSinPrecios(e.target.checked)}
              />
              <span>{t('catalog.ocultarPrecios')}</span>
            </label>
            <div className="catalog-seleccion-actions">
              <button
                type="button"
                className="catalog-seleccion-btn"
                onClick={handleCopiarSeleccion}
              >
                {t('catalog.copiarEnlaceSeleccion')}
              </button>
              <button
                type="button"
                className="catalog-seleccion-btn"
                onClick={() => abrirDossierImprimible(mueblesFiltrados, BRAND, { ocultarPrecios: sinPrecios, lang })}
              >
                {t('catalog.descargarDossier')}
              </button>
              <button
                type="button"
                className="catalog-seleccion-btn catalog-seleccion-btn--primary"
                onClick={() => setPresupuestoAbierto(true)}
              >
                {t('catalog.pedirPresupuestoRodaje')}
              </button>
              <a
                href={urlWhatsappSeleccion(mueblesFiltrados, {
                  lang,
                  ocultarPrecios: sinPrecios,
                  urlSeleccion: construirUrlSeleccion(mueblesFiltrados)
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="catalog-seleccion-btn catalog-seleccion-btn--whatsapp"
              >
                {t('catalog.enviarWhatsappSeleccion')}
              </a>
            </div>
          </div>
        </section>
      )}

      {!showFavorites && haySeleccion && !loading && (
        <section className="catalog-seleccion-banner" aria-label={t('catalog.seleccionCompartida')}>
          <div className="catalog-seleccion-info">
            <span className="catalog-seleccion-eyebrow">{t('catalog.seleccionCompartida')}</span>
            <p className="catalog-seleccion-count">
              {t('catalog.seleccionCompartida')} · {mueblesFiltrados.length}{' '}
              {mueblesFiltrados.length === 1 ? t('catalog.pieza') : t('catalog.piezas')}
            </p>
          </div>
          <div className="catalog-seleccion-actions">
            {mueblesFiltrados.length > 0 && (
              <>
                <button
                  type="button"
                  className="catalog-seleccion-btn"
                  onClick={() => abrirDossierImprimible(mueblesFiltrados)}
                >
                  {t('catalog.imprimirDossier')}
                </button>
                <button
                  type="button"
                  className="catalog-seleccion-btn catalog-seleccion-btn--primary"
                  onClick={() => setPresupuestoAbierto(true)}
                >
                  {t('catalog.solicitarPresupuestoRodaje')}
                </button>
              </>
            )}
            <button
              type="button"
              className="catalog-seleccion-btn catalog-seleccion-btn--link"
              onClick={() => actualizarParametro('seleccion', '')}
            >
              {t('catalog.verTodoCatalogo')}
            </button>
          </div>
        </section>
      )}

      {/* PANEL DE FILTROS EN 2 NIVELES */}
      <div className="catalog-filter-panel">
        <div className="catalog-filter-bar">
          <div className="filter-group filter-group--search">
            <label htmlFor="catalog-search-input">{t('catalog.buscarLabel')}</label>
            <input
              id="catalog-search-input"
              type="search"
              className="filter-input"
              placeholder={t('catalog.buscarPlaceholder')}
              aria-label={t('catalog.buscarAria')}
              value={qUrl}
              onChange={(e) => actualizarParametro('q', e.target.value)}
            />
          </div>

          <div className="filter-group">
            <label htmlFor="category-select">{t('catalog.categoriaLabel')}</label>
            <select
              id="category-select"
              value={categoriaUrl || ''}
              onChange={handleCategoryChange}
              className="filter-select"
            >
              <option value="">{t('catalog.todasCategorias')}</option>
              {categorias.filter(cat => !cat.categoria_padre_id).map(general => (
                <optgroup key={general.id} label={traducirCategoria(general.nombre, lang)}>
                  <option value={general.nombre}>{t('catalog.todoCategoria', { nombre: traducirCategoria(general.nombre, lang) })}</option>
                  {categorias
                    .filter(esp => esp.categoria_padre_id === general.id)
                    .map(esp => (
                      <option key={esp.id} value={esp.nombre}>{traducirCategoria(esp.nombre, lang)}</option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Siempre visible: por referencia se puede ordenar con o sin precios. Las opciones de
              precio, solo si hay precios (ordenPorPrecio). */}
          <div className="filter-group">
            <label htmlFor="sort-select">{t('catalog.ordenarPor')}</label>
            <select
              id="sort-select"
              value={orden}
              onChange={handleOrdenChange}
              className="filter-select"
            >
              <option value="recomendados">{t('catalog.ordenRecomendados')}</option>
              <option value="recientes">{t('catalog.ordenRecientes')}</option>
              <option value="referencia_asc">{t('catalog.ordenRefAsc')}</option>
              <option value="referencia_desc">{t('catalog.ordenRefDesc')}</option>
              {ordenPorPrecio && (
                <>
                  <option value="menor">{t('catalog.ordenMenor')}</option>
                  <option value="mayor">{t('catalog.ordenMayor')}</option>
                </>
              )}
            </select>
          </div>

          <div className="filter-group filter-group--view-toggle">
            <span className="filter-group-label-static">{t('catalog.vista')}</span>
            <CatalogViewToggle vista={vista} onChange={setVista} />
          </div>

          <div className="filter-group filter-group--filters-toggle">
            <button
              type="button"
              className={`catalog-filters-toggle-btn${filtrosAbiertos ? ' is-open' : ''}${filtrosAvanzadosActivos > 0 ? ' has-active' : ''}`}
              aria-expanded={filtrosAbiertos}
              aria-controls="catalog-advanced-filters"
              aria-label={filtrosAvanzadosActivos > 0 ? t('catalog.filtrosConContadorAria', { count: filtrosAvanzadosActivos }) : undefined}
              onClick={() => setFiltrosAbiertos((prev) => !prev)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="7" y1="12" x2="17" y2="12" />
                <line x1="10" y1="18" x2="14" y2="18" />
              </svg>
              <span>{t('catalog.filtrosBtn')}</span>
              {filtrosAvanzadosActivos > 0 && (
                <span className="catalog-filters-count" aria-hidden="true">{filtrosAvanzadosActivos}</span>
              )}
            </button>
          </div>
        </div>

        {filtrosAbiertos && (
          <div id="catalog-advanced-filters" className="catalog-advanced-panel">
            {!loading && materialesDisponibles.length > 0 && (
              <div className="filter-group">
                <label htmlFor="material-select">{t('catalog.materialLabel')}</label>
                <select
                  id="material-select"
                  value={materialSeleccionado}
                  onChange={(e) => actualizarParametro('material', e.target.value)}
                  className="filter-select"
                >
                  <option value="">{t('catalog.materialTodos')}</option>
                  {materialesDisponibles.map((mat) => (
                    <option key={mat} value={mat}>{mat}</option>
                  ))}
                </select>
              </div>
            )}

            {!loading && epocasDisponibles.length > 0 && (
              <div className="filter-group">
                <label htmlFor="epoca-select">{t('catalog.epocaLabel')}</label>
                <select
                  id="epoca-select"
                  value={epocaSeleccionada}
                  onChange={(e) => actualizarParametro('epoca', e.target.value)}
                  className="filter-select"
                >
                  <option value="">{t('catalog.epocaTodas')}</option>
                  {epocasDisponibles.map((ep) => (
                    <option key={ep} value={ep}>{ep}</option>
                  ))}
                </select>
              </div>
            )}

            {!loading && (hayVenta || hayAlquiler) && (
              <div className="filter-group">
                <label htmlFor="modalidad-select">{t('catalog.modalidadLabel')}</label>
                <select
                  id="modalidad-select"
                  value={modalidadFiltro}
                  onChange={(e) => actualizarParametro('modalidad', e.target.value)}
                  className="filter-select"
                >
                  <option value="">{t('catalog.modalidadTodas')}</option>
                  {hayVenta && <option value="compra">{t('catalog.modalidadCompra')}</option>}
                  {hayAlquiler && <option value="alquiler">{t('catalog.modalidadAlquiler')}</option>}
                </select>
              </div>
            )}

            {!loading && hayPrecios && (
              <div className="filter-group filter-group--price">
                <label htmlFor="precio-max-input">{t('catalog.precioMaxLabel')}</label>
                <input
                  id="precio-max-input"
                  type="number"
                  min="1"
                  placeholder={t('catalog.precioMaxPlaceholder')}
                  className="filter-input"
                  value={precioMaxUrl}
                  onChange={(e) => actualizarParametro('precioMax', e.target.value)}
                />
              </div>
            )}

            {!loading && hayMedidas && (
              <div className="filter-group filter-group--width">
                <label htmlFor="ancho-max-input">{t('catalog.anchoMaxLabel')}</label>
                <input
                  id="ancho-max-input"
                  type="number"
                  min="1"
                  placeholder={t('catalog.anchoMaxPlaceholder')}
                  className="filter-input"
                  value={anchoMaxUrl}
                  onChange={(e) => actualizarParametro('anchoMax', e.target.value)}
                />
              </div>
            )}

            <div className="filter-group filter-checkbox-group">
              <label className="checkbox-container">
                <input
                  type="checkbox"
                  checked={soloDisponibles}
                  onChange={(e) => actualizarParametro('disponible', e.target.checked ? '1' : '')}
                />
                <span className="checkbox-custom"></span>
                {t('catalog.disponible')}
              </label>
            </div>
          </div>
        )}
      </div>

      <FiltrosActivosChips
        categoria={categoriaUrl || ''}
        favoritos={showFavorites}
        busqueda={qUrl}
        material={materialSeleccionado}
        epoca={epocaSeleccionada}
        modalidad={modalidadFiltro}
        precioMax={precioMaxUrl}
        anchoMax={anchoMaxUrl}
        soloDisponibles={soloDisponibles}
        orden={orden}
        onQuitar={(clave) => actualizarParametro(clave, '')}
        onLimpiarTodo={limpiarFiltros}
      />

      {/* SKELETON LOADERS mientras carga */}
      {loading ? (
        <div className={`products-grid ${vista === 'grid-large' ? 'products-grid--large' : vista === 'grid-compact' ? 'products-grid--compact' : 'products-grid--normal'}`}>
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductSkeleton key={i} />
          ))}
        </div>
      ) : mueblesFiltrados.length > 0 ? (
        <>
          <div className="catalog-results-meta">
            <span>
              {t('catalog.mostrando', {
                shown: mueblesVisibles.length,
                total: mueblesFiltrados.length,
                unidad: mueblesFiltrados.length === 1 ? t('catalog.pieza') : t('catalog.piezas')
              })}
            </span>
          </div>
          {vista === 'table' ? (
            <ProductsTable productos={mueblesVisibles} />
          ) : (
            <div
              key={`${categoriaUrl || 'all'}-${qUrl}-${materialUrl}-${epocaUrl}-${modalidadFiltro}-${soloDisponibles}`}
              className={`products-grid products-grid--animated ${vista === 'grid-large' ? 'products-grid--large' : vista === 'grid-compact' ? 'products-grid--compact' : 'products-grid--normal'}`}
            >
              {mueblesVisibles.map((mueble, index) => (
                <div
                  key={mueble.id}
                  className="product-card-animated"
                  style={{ animationDelay: `${Math.min(index % POR_PAGINA, 10) * 0.04}s` }}
                >
                  <ProductCard mueble={mueble} />
                </div>
              ))}
            </div>
          )}
          {mueblesFiltrados.length > visibles && (
            <div className="catalog-load-more-wrap">
              <button
                type="button"
                className="catalog-load-more-btn"
                onClick={() => setVisibles((v) => v + POR_PAGINA)}
              >
                {t('catalog.cargarMas', { restantes: mueblesFiltrados.length - visibles })}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className={`empty-state${showFavorites ? ' empty-state--favoritos' : ''}`}>
          <h2>{showFavorites ? t('catalog.vacioFavoritos') : t('catalog.vacioCategoria')}</h2>
          <p>{t('catalog.vacioSubtitulo')}</p>
          {/* H40: una salida en vez de un callejón. Quita la categoría, los favoritos y el filtro de
              disponibles; si no había ninguno (el catálogo entero está vacío), no hay nada que quitar. */}
          {(showFavorites || haySeleccion || categoriaUrl || soloDisponibles || qUrl || materialUrl || epocaUrl || modalidadFiltro || precioMaxUrl || anchoMaxUrl) && (
            <button type="button" className="empty-state-btn" onClick={limpiarFiltros}>
              {showFavorites ? t('catalog.explorarCatalogo') : t('catalog.verTodoCatalogo')}
            </button>
          )}
        </div>
      )}

      {!loading && <VistosRecientemente muebles={todosLosMuebles} />}

      {presupuestoAbierto && (
        <PresupuestoRodajeModal
          piezas={mueblesFiltrados}
          onClose={() => setPresupuestoAbierto(false)}
        />
      )}
    </div>
  );
}