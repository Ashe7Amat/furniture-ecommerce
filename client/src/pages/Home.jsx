import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMuebles, getCategorias, getAjustesHome } from '../services/api';
import { useScrollReveal } from '../utils/useScrollReveal';
import ProductCard from '../components/ProductCard';
import ProductSkeleton from '../components/ProductSkeleton';
import VistosEn from '../components/VistosEn';
import Seo from '../components/Seo';
import { useIdioma } from '../context/LanguageContext';
import { traducirCategoria } from '../i18n/traducciones';
import { BRAND } from '../theme/brand.config';
import '../styles/Home.css';

// Fotos reales del almacén para el slider del hero (estilo banner rotativo tipo IKEA/Kave Home).
// H42: cada foto en tres tamaños. El hero ocupa todo el ancho de la pantalla: en el móvil (la foto
// arriba, en 4:3) va la de 800 px; hasta 1200 px de pantalla, la de 1200; por encima, el original de
// 1600. hero-showroom es vertical y ya mide 1200 de ancho: no tiene versión de 1200.

const HERO_SLIDES = [
    { src: '/img/hero-almacen.webp', movil: '/img/hero-almacen-800.webp', tableta: '/img/hero-almacen-1200.webp', altKey: 'home.heroSlide1Alt' },
    { src: '/img/hero-aerea.webp', movil: '/img/hero-aerea-800.webp', tableta: '/img/hero-aerea-1200.webp', altKey: 'home.heroSlide2Alt' },
    { src: '/img/hero-sillones.webp', movil: '/img/hero-sillones-800.webp', tableta: '/img/hero-sillones-1200.webp', altKey: 'home.heroSlide3Alt' },
    { src: '/img/hero-showroom.webp', movil: '/img/hero-showroom-800.webp', altKey: 'home.heroSlide4Alt' },
];
// El mismo corte que el CSS del hero (Home.css): por debajo de 768 px, foto arriba y texto debajo.
const HERO_MEDIA_MOVIL = '(max-width: 767.98px)';
const HERO_MEDIA_TABLETA = '(max-width: 1200px)';
const HERO_SLIDE_INTERVAL_MS = 5500;
// H49: las fotos se apilan dentro de la pantalla (con opacity 0), así que el navegador las descarga todas al
// cargar aunque lleven loading="lazy". Ahora solo hay <img> de la foto que se ve y de las que ya se han
// visto; la siguiente se pide este tiempo después de mostrar la actual, 2,5 s antes de que le toque.
const HERO_PRECARGA_MS = 3000;

export default function Home() {
    const { lang, t } = useIdioma();
    const [categorias, setCategorias] = useState([]);
    const [destacados, setDestacados] = useState([]);
    const [todosLosMuebles, setTodosLosMuebles] = useState([]);
    const [erroresImagenCat, setErroresImagenCat] = useState(() => new Set());
    const [loading, setLoading] = useState(true);
    const [heroSlide, setHeroSlide] = useState(0);
    const [heroPedidas, setHeroPedidas] = useState(() => new Set([0]));
    const galleryRef = useScrollReveal();
    const sustainabilityRef = useScrollReveal();
    const slides = HERO_SLIDES;
    const totalSlides = slides.length;
    const categoriasGenerales = categorias.filter(cat => !cat.categoria_padre_id);

    const normalizarCat = (valor) => String(valor || '').trim().toLowerCase();
    const piezasDisponibles = todosLosMuebles.filter(
        (m) => m.estado !== 'vendido' && m.estado !== 'alquilado'
    );
    const contarDisponiblesCategoria = (cat) => {
        const nombres = new Set([normalizarCat(cat.nombre)]);
        for (const hija of categorias) {
            if (hija.categoria_padre_id === cat.id && hija.nombre) {
                nombres.add(normalizarCat(hija.nombre));
            }
        }
        return piezasDisponibles.filter((m) => nombres.has(normalizarCat(m.categoria))).length;
    };

    const marcarErrorImagenCat = (catId) => {
        setErroresImagenCat((prev) => {
            if (prev.has(catId)) return prev;
            const next = new Set(prev);
            next.add(catId);
            return next;
        });
    };

    useEffect(() => {
        const timer = setInterval(() => {
            setHeroSlide(prev => (prev + 1) % totalSlides);
        }, HERO_SLIDE_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [totalSlides]);

    // La foto que se ve se queda pedida (para el fundido al salir) y la siguiente se pide poco antes de
    // que le toque. Al pulsar un punto, la foto elegida sale en ese mismo render (ver abajo).
    useEffect(() => {
        const anadir = (i) => setHeroPedidas(prev => (prev.has(i) ? prev : new Set(prev).add(i)));
        anadir(heroSlide);
        const siguiente = (heroSlide + 1) % totalSlides;
        const pedirSiguiente = setTimeout(() => anadir(siguiente), HERO_PRECARGA_MS);
        return () => clearTimeout(pedirSiguiente);
    }, [heroSlide, totalSlides]);

    useEffect(() => {
        const cargarPortada = async () => {
            try {
                const [dataCat, ajustes] = await Promise.all([
                    getCategorias(),
                    getAjustesHome()
                ]);
                setCategorias(Array.isArray(dataCat) ? dataCat : []);

                // Si el panel eligió piezas destacadas, se enseñan EXCLUSIVAMENTE esas y en su orden. Si ninguna de las
                // elegidas existe ya (borradas), o no hay selección, se vuelve a las 4 más recientes.
                const ids = Array.isArray(ajustes?.productos_destacados) ? ajustes.productos_destacados.map(String) : [];
                let elegidas = [];
                let todosCatalogo = null;
                if (ids.length > 0) {
                    const todos = await getMuebles();
                    todosCatalogo = Array.isArray(todos) ? todos : [];
                    const porId = new Map(todosCatalogo.map(m => [String(m.id), m]));
                    elegidas = ids.map(id => porId.get(id)).filter(Boolean);
                }
                if (elegidas.length > 0) {
                    setDestacados(elegidas);
                    setTodosLosMuebles(todosCatalogo || []);
                } else {
                    const [recientes, todos] = await Promise.all([
                        getMuebles({ limit: 4 }),
                        todosCatalogo ? Promise.resolve(todosCatalogo) : getMuebles()
                    ]);
                    setDestacados(Array.isArray(recientes) ? recientes : []);
                    setTodosLosMuebles(Array.isArray(todos) ? todos : []);
                }
            } catch (error) {
                console.error("Error al alimentar la portada:", error);
            } finally {
                setLoading(false);
            }
        };
        cargarPortada();
    }, []);

    const fotosGaleria = ['/img/galeria-rincon.webp', '/img/galeria-butacas.webp'];
    // En el móvil la galería va a todo el ancho y 300 px de alto: basta la versión de 800 px de cada foto
    // (61 y 121 KB en vez de 167 y 311). Los originales miden 1200 de ancho.
    const srcSetGaleria = (src) => `${src.replace(/\.webp$/, '-800.webp')} 800w, ${src} 1200w`;
    const sizesGaleria = '(max-width: 768px) 100vw, 34vw';

    const jsonLdLocalBusiness = {
        '@context': 'https://schema.org',
        // FurnitureStore es el tipo de LocalBusiness para una tienda de muebles. Sin teléfono ni horario:
        // los de brand.config.js son de ejemplo, y Google los enseñaría como reales.
        '@type': 'FurnitureStore',
        '@id': `${BRAND.web}/#localbusiness`,
        'name': BRAND.nombre,
        'image': `${BRAND.web}/og-image.png`,
        'url': BRAND.web,
        'email': BRAND.contacto.email,
        'address': {
            '@type': 'PostalAddress',
            'streetAddress': BRAND.contacto.direccion,
            'addressLocality': BRAND.contacto.ciudad,
            'postalCode': BRAND.contacto.codigoPostal,
            'addressCountry': BRAND.contacto.pais
        },
        'sameAs': [
            BRAND.redes.instagram
        ].filter(Boolean)
    };

    const descripcionPortada = t('home.descripcionPortada');

    return (
        <>
            <Seo
                title={t('home.seoTitle')}
                description={descripcionPortada}
                url="/"
                canonical="/"
                jsonLd={jsonLdLocalBusiness}
            />
            {/* HERO A PANTALLA COMPLETA: fuera de .home-page para no quedar limitado a su ancho máximo
                ni a su relleno lateral. En móvil, foto arriba y texto debajo sobre fondo oscuro. */}
            <section className="home-hero">
                <div className="hero-content">
                    <span className="hero-subtitle">{BRAND.eslogan}</span>
                    <h1 className="hero-title">{BRAND.nombreCorto}{' '}<span className="hero-title-ciudad">{BRAND.contacto.ciudad}</span></h1>
                    <p className="hero-description">
                        {descripcionPortada}
                    </p>
                    {/* Los dos caminos de la marca: piezas para casa y piezas para producciones. */}
                    <div className="hero-acciones">
                        <Link to="/catalogo" className="btn-hero-black">
                            {t('home.verCatalogo')}
                            <svg className="btn-hero-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="5" y1="12" x2="19" y2="12" />
                                <polyline points="12 5 19 12 12 19" />
                            </svg>
                        </Link>
                        <Link to="/alquiler-rodajes" className="btn-hero-outline">
                            {t('home.alquilarRodajes')}
                            <svg className="btn-hero-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="5" y1="12" x2="19" y2="12" />
                                <polyline points="12 5 19 12 12 19" />
                            </svg>
                        </Link>
                    </div>
                </div>
                <div className="hero-image-box">
                    {slides.map((slide, i) => (heroPedidas.has(i) || i === heroSlide) && (
                        // <picture> no cambia la maqueta: la <img> sigue posicionada respecto a .hero-image-box.
                        <picture key={`${slide.src}-${i}`}>
                            {slide.movil && <source media={HERO_MEDIA_MOVIL} srcSet={slide.movil} />}
                            {slide.tableta && <source media={HERO_MEDIA_TABLETA} srcSet={slide.tableta} />}
                            <img
                                src={slide.src}
                                alt={t(slide.altKey)}
                                width="800"
                                height="600"
                                decoding="async"
                                // React 18 solo reconoce la grafía en minúsculas: con "fetchPriority" avisa de
                                // prop desconocida. ESLint (react/no-unknown-property) espera la de React 19.
                                // eslint-disable-next-line react/no-unknown-property
                                fetchpriority={i === 0 ? 'high' : undefined}
                                loading={i === 0 ? undefined : 'lazy'}
                                className={`hero-slide-img${i === heroSlide ? ' is-active' : ''}`}
                            />
                        </picture>
                    ))}
                    {totalSlides > 1 && (
                    <div className="hero-slide-dots">
                        {slides.map((slide, i) => (
                            <button
                                key={`${slide.src}-${i}`}
                                type="button"
                                className={`hero-dot${i === heroSlide ? ' is-active' : ''}`}
                                aria-label={t('home.verFoto', { n: i + 1, total: totalSlides })}
                                aria-current={i === heroSlide}
                                onClick={() => setHeroSlide(i)}
                            >
                                <span className="hero-dot-bar" aria-hidden="true" />
                            </button>
                        ))}
                    </div>
                    )}
                </div>
            </section>

            <div className="home-page">
                {/* CATEGORÍAS EDITORIALES */}
                <section className="home-categories-section" aria-labelledby="home-categories-title">
                    <div className="home-categories-header">
                        <h2 id="home-categories-title" className="home-section-title">{t('home.compraPorCategoria')}</h2>
                    </div>
                    <div className="home-categories-grid">
                        {categoriasGenerales.map(cat => {
                            const tieneImagen = Boolean(cat.imagen_url) && !erroresImagenCat.has(cat.id);
                            const disponibles = contarDisponiblesCategoria(cat);
                            const textoDisponibles = disponibles === 1
                                ? t('home.piezaDisponible')
                                : t('home.piezasDisponibles', { count: disponibles });
                            return (
                                <Link
                                    key={cat.id}
                                    to={`/catalogo?categoria=${encodeURIComponent(cat.nombre)}`}
                                    className={`home-cat-card${tieneImagen ? ' has-image' : ' is-fallback'}`}
                                >
                                    {tieneImagen ? (
                                        <img
                                            src={cat.imagen_url}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                            className="home-cat-img"
                                            onError={() => marcarErrorImagenCat(cat.id)}
                                        />
                                    ) : (
                                        <span className="home-cat-monogram" aria-hidden="true">
                                            {(cat.nombre || '').slice(0, 2).toUpperCase()}
                                        </span>
                                    )}
                                    <div className="home-cat-overlay" aria-hidden="true" />
                                    <div className="home-cat-content">
                                        <div className="home-cat-meta">
                                            <span className="home-cat-title">{traducirCategoria(cat.nombre, lang)}</span>
                                            {!loading && (
                                                <span className="home-cat-count">{textoDisponibles}</span>
                                            )}
                                        </div>
                                        <span className="home-cat-cta">
                                            {t('home.explorarCategoria')}
                                            <svg
                                                className="home-cat-arrow"
                                                width="16"
                                                height="16"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden="true"
                                            >
                                                <line x1="5" y1="12" x2="19" y2="12" />
                                                <polyline points="12 5 19 12 12 19" />
                                            </svg>
                                        </span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* FEED DE PIEZAS DESTACADAS */}
                <section className="home-featured-section">
                    <div className="featured-header-flex">
                        <h2 className="home-section-title">{t('home.piezasDestacadas')}</h2>
                        <Link to="/catalogo" className="link-underline-clean">{t('home.verCatalogoCompleto')}</Link>
                    </div>

                    {loading ? (
                        <div className="home-products-grid" role="status" aria-label={t('home.cargandoPiezas')}>
                            {Array.from({ length: 4 }).map((_, i) => (
                                <ProductSkeleton key={i} />
                            ))}
                        </div>
                    ) : (
                        <div className="home-products-grid">
                            {destacados.map(mueble => (
                                <ProductCard key={mueble.id} mueble={mueble} nivelTitulo="h3" />
                            ))}
                        </div>
                    )}
                </section>

                {/* PRODUCCIONES DONDE HAN SALIDO LAS PIEZAS (no se pinta mientras la lista esté vacía) */}
                <VistosEn />

                {/* GALERÍA DE AMBIENTE */}
                <section className="home-gallery-section reveal-init" ref={galleryRef}>
                    <div className={`gallery-grid${fotosGaleria.length >= 3 ? ' gallery-grid--tres' : ''}`}>
                        <img
                            src={fotosGaleria[0]}
                            srcSet={srcSetGaleria(fotosGaleria[0])}
                            sizes={sizesGaleria}
                            alt={t('home.galeriaAlt1')}
                            className="gallery-img"
                            loading="lazy"
                            decoding="async"
                        />
                        <div className="gallery-text-block">
                            <p>
                                {t('home.galeriaTexto')}{' '}
                                <a
                                    href={BRAND.redes.instagram}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="gallery-hashtag"
                                >
                                    {BRAND.hashtag}
                                </a>.
                            </p>
                        </div>
                        <img
                            src={fotosGaleria[1]}
                            srcSet={srcSetGaleria(fotosGaleria[1])}
                            sizes={sizesGaleria}
                            alt={t('home.galeriaAlt2')}
                            className="gallery-img"
                            loading="lazy"
                            decoding="async"
                        />
                        {fotosGaleria.length >= 3 && (
                            <img
                                src={fotosGaleria[2]}
                                srcSet={srcSetGaleria(fotosGaleria[2])}
                                sizes={sizesGaleria}
                                alt={t('home.galeriaAlt3')}
                                className="gallery-img"
                                loading="lazy"
                                decoding="async"
                            />
                        )}
                    </div>
                </section>

                {/* CÓMO FUNCIONA */}
                <section className="home-steps-section" aria-labelledby="home-steps-title">
                    <div className="home-steps-head">
                        <span className="home-steps-eyebrow">{t('home.pasosEyebrow')}</span>
                        <h2 id="home-steps-title" className="home-section-title">{t('home.pasosTitulo')}</h2>
                    </div>
                    <div className="home-steps-grid">
                        <article className="home-step-card">
                            <span className="home-step-num">01</span>
                            <h3>{t('home.paso1Titulo')}</h3>
                            <p>{t('home.paso1Desc')}</p>
                        </article>
                        <article className="home-step-card">
                            <span className="home-step-num">02</span>
                            <h3>{t('home.paso2Titulo')}</h3>
                            <p>{t('home.paso2Desc', { ciudad: BRAND.contacto.ciudad })}</p>
                        </article>
                        <article className="home-step-card">
                            <span className="home-step-num">03</span>
                            <h3>{t('home.paso3Titulo')}</h3>
                            <p>{t('home.paso3Desc')}</p>
                        </article>
                    </div>
                </section>

                {/* SEGUNDA VIDA */}
                <section className="home-sustainability reveal-init" ref={sustainabilityRef}>
                    <div className="sustainability-layout">
                        <div className="sustainability-content">
                            <h2>{t('home.sostenibilidadTitulo')}</h2>
                            <p>{t('home.sostenibilidadDesc')}</p>
                        </div>
                    </div>
                </section>
            </div>
        </>
    );
}