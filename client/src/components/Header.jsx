import React, { useContext, useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { CartContext } from '../context/CartContext';
import { useIdioma } from '../context/LanguageContext';
import {
  IDIOMAS,
  IDIOMA_NOMBRES,
  traducirCategoria,
  traducirCampoMueble
} from '../i18n/traducciones';
import { getCategorias, getMuebles } from '../services/api';
import { formatPrice } from '../utils/format';
import { PLACEHOLDER_IMG } from '../utils/images';
import { conOrdenDeLaUrl } from '../utils/ordenEnUrl';
import { rutaMueble } from '../utils/slugMueble';
import Logo from './Logo';
import EnlaceComoLlegar from './EnlaceComoLlegar';
import '../styles/HeaderFooter.css';
import { BRAND } from '../theme/brand.config';

// Clave del tema claro/oscuro elegido con el botón. Sale de BRAND.idInterno: cambiarlo en una web en
// marcha haría perder la elección guardada de cada visitante.
const CLAVE_TEMA = `${BRAND.idInterno}Theme`;

const getSystemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

const normalizarTexto = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const Header = () => {
  const { user, logout } = useContext(AuthContext);
  const { showToast } = useContext(ToastContext);
  const { favorites } = useContext(FavoritesContext);
  const { cartItems, toggleCart } = useContext(CartContext);
  const { lang, setLang, t } = useIdioma();
  
  const [categorias, setCategorias] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLangOpen, setIsLangOpen] = useState(false);
  
  // Search state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  
  // Megamenu state
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProductsMenuOpen, setIsProductsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Tema (claro/oscuro)
  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    const saved = localStorage.getItem(CLAVE_TEMA);
    if (saved === 'dark' || saved === 'light') return saved === 'dark';
    return getSystemPrefersDark();
  });

  const dropdownRef = useRef(null);
  const langDropdownRef = useRef(null);
  const langButtonRef = useRef(null);
  // Buscador (H39): el campo recibe el foco al abrirse y, al cerrarlo, el foco vuelve al botón
  // que lo abrió (la barra en escritorio o la lupa en el móvil).
  const searchInputRef = useRef(null);
  const searchOpenerRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const saved = localStorage.getItem(CLAVE_TEMA);
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleTheme = () => {
    const next = isDarkTheme ? 'light' : 'dark';
    setIsDarkTheme(!isDarkTheme);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(CLAVE_TEMA, next);
  };

  useEffect(() => {
    getCategorias().then(data => setCategorias(data));
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(event.target)) {
        setIsLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isLangOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsLangOpen(false);
        langButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isLangOpen]);

  // Carga perezosa del catálogo al abrir el buscador por primera vez
  useEffect(() => {
    if (isSearchOpen && allProducts.length === 0) {
      getMuebles().then(data => setAllProducts(Array.isArray(data) ? data : []));
    }
  }, [isSearchOpen, allProducts.length]);

  // Filtrado en vivo — insensible a mayúsculas y tildes sobre nombre, categoría, referencia y descripción
  useEffect(() => {
    const term = normalizarTexto(searchTerm.trim());
    if (term.length === 0) {
      setSearchResults([]);
      return;
    }
    const filtered = allProducts.filter(p =>
      normalizarTexto(p.nombre).includes(term) ||
      normalizarTexto(traducirCampoMueble(p, 'nombre', lang)).includes(term) ||
      normalizarTexto(p.categoria).includes(term) ||
      normalizarTexto(traducirCampoMueble(p, 'categoria', lang)).includes(term) ||
      normalizarTexto(p.referencia).includes(term) ||
      normalizarTexto(p.descripcion).includes(term) ||
      normalizarTexto(traducirCampoMueble(p, 'descripcion', lang)).includes(term)
    );
    setSearchResults(filtered);
  }, [searchTerm, allProducts, lang]);

  // Desde el propio catálogo, cambiar de categoría en el menú conserva el orden elegido (?orden=).
  const handleNavClick = (e, category) => {
    e.preventDefault();
    setIsMenuOpen(false);
    setIsProductsMenuOpen(false);
    navigate(conOrdenDeLaUrl(`/catalogo?categoria=${category}`, searchParams));
  };

  const handleLinkClick = (path) => {
    setIsMenuOpen(false);
    setIsProductsMenuOpen(false);
    navigate(path);
  };

  const openSearch = (event) => {
    searchOpenerRef.current = event?.currentTarget || null;
    setIsSearchOpen(true);
  };

  // Sin resultados (H40): vacía el término y deja el foco en el campo para escribir otro.
  const clearSearchTerm = () => {
    setSearchTerm('');
    searchInputRef.current?.focus();
  };

  const closeSearch = () => {
    setIsSearchOpen(false);
    setSearchTerm('');
    setSearchResults([]);
    searchOpenerRef.current?.focus();
    searchOpenerRef.current = null;
  };

  const irAlCatalogoConBusqueda = () => {
    const limpio = searchTerm.trim();
    if (!limpio) return;
    closeSearch();
    navigate(`/catalogo?q=${encodeURIComponent(limpio)}`);
  };

  // Al abrir, el foco va al campo; con Escape se cierra, como cualquier panel superpuesto.
  useEffect(() => {
    if (!isSearchOpen) return undefined;
    searchInputRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeSearch();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        setIsProductsMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const handleLogout = () => {
    logout();
    setIsDropdownOpen(false);
    showToast(t('header.sesionCerradaToast'), 'success');
    navigate('/');
  };

  const toggleDropdown = () => {
    setIsDropdownOpen(!isDropdownOpen);
  };

  return (
    <>
      <header className={`kave-header${isScrolled ? ' is-scrolled' : ''}`}>
        <div className="header-left">
          <button
            className="hamburger-btn icon-btn"
            onClick={() => setIsMenuOpen(true)}
            aria-label={t('header.abrirMenu')}
            aria-expanded={isMenuOpen}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="header-icon-svg" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <Link to="/" className="logo" aria-label={t('header.logoAria', { nombreCorto: BRAND.nombreCorto })}><Logo className="logo-svg" /></Link>
        </div>
        
        <div className="header-center">
          <button type="button" className="header-search-bar" onClick={openSearch}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--secondary-color)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: '16px' }} aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span className="search-placeholder">{t('header.buscarPlaceholder')}</span>
          </button>
        </div>

        <div className="header-right">
          {/* Selector desplegable compacto de idioma ES · CA · EN · FR */}
          <div className="lang-dropdown" ref={langDropdownRef}>
            <button
              ref={langButtonRef}
              type="button"
              className={`lang-dropdown-btn${isLangOpen ? ' is-open' : ''}`}
              onClick={() => setIsLangOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={isLangOpen}
              aria-label={t('header.idiomaActual', { nombre: IDIOMA_NOMBRES[lang] || lang.toUpperCase() })}
            >
              <span className="lang-dropdown-code">{lang.toUpperCase()}</span>
              <span className="lang-dropdown-caret" aria-hidden="true">▾</span>
            </button>
            {isLangOpen && (
              <ul
                className="lang-dropdown-menu"
                role="listbox"
                aria-label={t('header.selectorIdioma')}
              >
                {IDIOMAS.map((codigo) => (
                  <li key={codigo} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={lang === codigo}
                      className={`lang-dropdown-option${lang === codigo ? ' is-active' : ''}`}
                      onClick={() => {
                        setLang(codigo);
                        setIsLangOpen(false);
                        langButtonRef.current?.focus();
                      }}
                    >
                      <span className="lang-option-code">{codigo.toUpperCase()}</span>
                      <span className="lang-option-name">{IDIOMA_NOMBRES[codigo]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Solo en el móvil (CSS): ahí la barra de búsqueda no cabe y está oculta (H39). */}
          <button
            type="button"
            className="icon-btn header-search-mobile-btn"
            onClick={openSearch}
            aria-label={t('header.buscar')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="header-icon-svg" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>

          <button
            className="icon-btn theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={isDarkTheme ? t('header.modoClaro') : t('header.modoOscuro')}
            aria-pressed={isDarkTheme}
          >
            {isDarkTheme ? (
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" className="header-icon-svg" aria-hidden="true">
                <path d="M20 14.6A8.6 8.6 0 0 1 9.4 4a8.6 8.6 0 1 0 10.6 10.6z" />
              </svg>
            ) : (
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="header-icon-svg" aria-hidden="true">
                <circle cx="12" cy="12" r="4.2" />
                <path d="M12 2.5v2.4M12 19.1v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" />
              </svg>
            )}
          </button>

          <Link to="/cuenta?tab=favoritos" className="icon-btn header-fav-btn" aria-label={t('header.favoritos')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill={favorites.length > 0 ? "var(--accent-color)" : "none"} stroke={favorites.length > 0 ? "var(--accent-color)" : "currentColor"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="header-icon-svg" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            {favorites.length > 0 && <span className="fav-badge">{favorites.length}</span>}
          </Link>
          
          {user ? (
            <div className="user-menu" ref={dropdownRef}>
              <button className="icon-btn user-menu-btn" onClick={toggleDropdown} aria-label={t('header.cuenta')}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="header-icon-svg" aria-hidden="true">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span className="user-name">{t('header.hola', { nombre: user.nombre || user.email.split('@')[0] })}</span>
              </button>
              {isDropdownOpen && (
                <div className="user-dropdown">
                  <Link to="/cuenta" className="dropdown-item" onClick={() => setIsDropdownOpen(false)}>
                    {t('header.miCuenta')}
                  </Link>
                  {user.rol === 'admin' && (
                    <Link to="/admin" className="dropdown-item" onClick={() => setIsDropdownOpen(false)}>
                      {t('header.panelAdmin')}
                    </Link>
                  )}
                  <button className="dropdown-item logout-action" onClick={handleLogout}>
                    {t('header.cerrarSesion')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="icon-btn" aria-label={t('header.cuenta')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="header-icon-svg" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </Link>
          )}
          
          <button
            className="icon-btn header-fav-btn"
            aria-label={cartItems.length > 0 ? t('header.carritoConItems', { count: cartItems.length, items: cartItems.length === 1 ? t('header.articulo') : t('header.articulos') }) : t('header.cesta')}
            onClick={toggleCart}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="header-icon-svg" aria-hidden="true">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            {cartItems.length > 0 && <span className="fav-badge">{cartItems.length}</span>}
          </button>
        </div>
      </header>

      {/* --- SEARCH OVERLAY (always in DOM, toggled via CSS class) --- */}
      <div
        className={`search-overlay${isSearchOpen ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={t('header.buscarCatalogo')}
        aria-hidden={!isSearchOpen}
      >
        <div className="search-backdrop" onClick={closeSearch}></div>
        <div className="search-panel">
          <div className="search-panel-header">
            <input 
              type="text" 
              placeholder={t('header.buscarPlaceholder')} 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchTerm.trim()) {
                  e.preventDefault();
                  irAlCatalogoConBusqueda();
                }
              }}
              tabIndex={isSearchOpen ? 0 : -1}
              ref={searchInputRef}
              aria-label={t('header.buscarCatalogo')}
              autoComplete="off"
            />
            <button className="close-search-btn" onClick={closeSearch} tabIndex={isSearchOpen ? 0 : -1}>{t('header.cerrar')}</button>
          </div>
          <div className="search-panel-content">
            <div className="search-suggestions">
              <h2>{t('header.sugerencias')}</h2>
              <ul>
                {categorias.filter(cat => !cat.categoria_padre_id).map(cat => (
                  <li key={cat.id}>
                    {/* Un botón, no el <li> con onClick: así se llega con el teclado (auditoría de accesibilidad). */}
                    <button type="button" className="search-suggestion-btn" tabIndex={isSearchOpen ? 0 : -1} onClick={(e) => { closeSearch(); handleNavClick(e, cat.nombre); }}>{traducirCategoria(cat.nombre, lang)}</button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="search-results">
              <h2>{searchTerm ? t('header.resultados') : t('header.tePuedeInteresar')}</h2>

              {/* Resultados predictivos */}
              {searchTerm.trim() ? (
                searchResults.length > 0 ? (
                  <div className="search-live-results">
                    {searchResults.slice(0, 6).map(producto => (
                      <Link
                        to={rutaMueble(producto)}
                        key={producto.id}
                        className="search-live-item"
                        onClick={closeSearch}
                      >
                        <img
                          src={producto.imagenes?.[0] || PLACEHOLDER_IMG}
                          alt={traducirCampoMueble(producto, 'nombre', lang)}
                          className="search-live-img"
                          loading="lazy"
                          decoding="async"
                        />
                        <div className="search-live-info">
                          <span className="search-live-name">{traducirCampoMueble(producto, 'nombre', lang)}</span>
                          <span className="search-live-cat">
                            {traducirCampoMueble(producto, 'categoria', lang)}
                            {producto.referencia ? ` · ${t('header.refPrefix')} ${producto.referencia}` : ''}
                          </span>
                        </div>
                        <span className="search-live-price">
                          {producto.precio_venta ? `${formatPrice(producto.precio_venta)} €` : (producto.precio_alquiler_dia ? t('header.precioDia', { precio: formatPrice(producto.precio_alquiler_dia) }) : '')}
                        </span>
                      </Link>
                    ))}
                    {searchResults.length > 6 && (
                      <button
                        type="button"
                        className="search-view-all-btn"
                        onClick={irAlCatalogoConBusqueda}
                      >
                        {t('header.verResultados', { count: searchResults.length })}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="no-results">
                    <p className="no-results-text">
                      {t('header.sinResultados')} &ldquo;<strong>{searchTerm}</strong>&rdquo;
                    </p>
                    <button type="button" className="clear-search-btn" onClick={clearSearchTerm}>
                      {t('header.limpiarBusqueda')}
                    </button>
                  </div>
                )
              ) : (
                /* Estado vacío — grid editorial por defecto */
                <div className="search-results-grid">
                  <p className="no-results-text">{t('header.empiezaEscribir')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* --- SIDE MENU (always in DOM, toggled via CSS class) --- */}
      <div className={`mega-menu-overlay${isMenuOpen ? ' open' : ''}`}>
        <div className="mega-menu-backdrop" onClick={() => { setIsMenuOpen(false); setIsProductsMenuOpen(false); }}></div>
        
        {/* Primera capa (Main Menu) */}
        <div className={`mega-menu-panel primary-panel${isMenuOpen ? ' open' : ''}${isProductsMenuOpen ? ' shifted' : ''}`}>
          <div className="mega-menu-header">
            <Link to="/" className="logo" aria-label={t('header.logoAria', { nombreCorto: BRAND.nombreCorto })} onClick={() => { setIsMenuOpen(false); setIsProductsMenuOpen(false); }}><Logo className="logo-svg" /></Link>
            <button className="mega-menu-close" onClick={() => { setIsMenuOpen(false); setIsProductsMenuOpen(false); }} aria-label={t('header.cerrarMenu')}>✕</button>
          </div>
          <ul className="mega-menu-list">
            <li>
              <button className="mega-menu-item" onClick={() => setIsProductsMenuOpen(true)}>
                {t('header.productos')} <span className="arrow" aria-hidden="true">›</span>
              </button>
            </li>
            <li>
              <button className="mega-menu-item" onClick={() => handleLinkClick('/catalogo')}>
                {t('header.catalogoCompleto')}
              </button>
            </li>
            <li>
              <button className="mega-menu-item" onClick={() => handleLinkClick('/alquiler-rodajes')}>
                {t('header.alquilerRodajes')}
              </button>
            </li>
            <li>
              <button className="mega-menu-item" onClick={() => handleLinkClick('/sobre-nosotros')}>
                {t('header.sobreNosotros')}
              </button>
            </li>
            <li>
              <button className="mega-menu-item" onClick={() => handleLinkClick('/sostenibilidad')}>
                {t('header.sostenibilidad')}
              </button>
            </li>
            <li>
              <button className="mega-menu-item" onClick={() => handleLinkClick('/contacto')}>
                {t('header.contactoCita')}
              </button>
            </li>
          </ul>
          <div className="mega-menu-footer">
            <div className="mega-menu-lang" role="group" aria-label={t('header.selectorIdioma')}>
              <span className="mega-menu-lang-label">{t('header.idiomaLabel')}</span>
              <div className="mega-menu-lang-pills">
                {IDIOMAS.map((codigo) => (
                  <button
                    key={codigo}
                    type="button"
                    className={`mega-menu-lang-btn${lang === codigo ? ' is-active' : ''}`}
                    onClick={() => setLang(codigo)}
                    aria-pressed={lang === codigo}
                    aria-label={t(`header.idioma.${codigo}`)}
                  >
                    {codigo.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="mega-menu-showroom">
              <span className="mega-menu-showroom-label">{t('header.almacenLabel')}</span>
              <p className="mega-menu-showroom-address">
                {BRAND.contacto.direccion} · {BRAND.contacto.codigoPostal} {BRAND.contacto.ciudad}
              </p>
              <div className="mega-menu-showroom-actions">
                <EnlaceComoLlegar className="mega-menu-showroom-link" />
                <button
                  type="button"
                  className="mega-menu-showroom-link"
                  onClick={() => handleLinkClick('/contacto')}
                >
                  {t('header.pedirCita')} &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Segunda capa (Products Submenu) */}
        <div className={`mega-menu-panel secondary-panel${isProductsMenuOpen ? ' open' : ''}`}>
          <div className="mega-menu-header">
            <button className="mega-menu-back" onClick={() => setIsProductsMenuOpen(false)}>{t('header.volver')}</button>
            <h2>{t('header.productos')}</h2>
            <button className="mega-menu-close" onClick={() => { setIsMenuOpen(false); setIsProductsMenuOpen(false); }} aria-label={t('header.cerrarMenu')}>✕</button>
          </div>
          <ul className="mega-menu-list sub-list">
            {categorias.filter(cat => !cat.categoria_padre_id).map(general => (
              <React.Fragment key={general.id}>
                <li>
                  <button
                    className="mega-menu-item mega-menu-item--general"
                    onClick={(e) => handleNavClick(e, general.nombre)}
                  >
                    {traducirCategoria(general.nombre, lang)}
                  </button>
                </li>
                {categorias
                  .filter(esp => esp.categoria_padre_id === general.id)
                  .map(esp => (
                    <li key={esp.id}>
                      <button
                        className="mega-menu-item mega-menu-item--especifica"
                        onClick={(e) => handleNavClick(e, esp.nombre)}
                      >
                        {traducirCategoria(esp.nombre, lang)}
                      </button>
                    </li>
                  ))}
              </React.Fragment>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
};

export default Header;
