import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getMuebles, getCategorias, getAjustesHome } from '../services/api';
import { useScrollReveal } from '../utils/useScrollReveal';
import { RUTA_ALQUILER } from '../utils/preguntarPorPieza';
import ProductCard from '../components/ProductCard';
import ProductSkeleton from '../components/ProductSkeleton';
import VistosEn from '../components/VistosEn';
import Seo from '../components/Seo';
import { BRAND } from '../theme/brand.config';
import '../styles/Home.css';
import { BRAND } from '../theme/brand.config';

// Fotos reales del almacén para el slider del hero (estilo banner rotativo tipo IKEA/Kave Home).
// H42: cada foto en tres tamaños. El hero ocupa todo el ancho de la pantalla: en el móvil (la foto
// arriba, en 4:3) va la de 800 px; hasta 1200 px de pantalla, la de 1200; por encima, el original de
// 1600. hero-showroom es vertical y ya mide 1200 de ancho: no tiene versión de 1200.
// Texto de la portada: el párrafo del hero y la descripción para buscadores
const DESCRIPCION_PORTADA = `Un espacio único en el corazón de ${BRAND.contacto.ciudad} donde el diseño, la restauración y la creatividad se encuentran. Piezas con historia, cuidadas al detalle para dar vida a tus espacios.`;

const HERO_SLIDES = [
    { src: '/img/hero-almacen.webp', movil: '/img/hero-almacen-800.webp', tableta: '/img/hero-almacen-1200.webp', alt: `Vista general del almacén de ${BRAND.nombre}` },
    { src: '/img/hero-aerea.webp', movil: '/img/hero-aerea-800.webp', tableta: '/img/hero-aerea-1200.webp', alt: `Vista aérea del almacén de ${BRAND.nombre}` },
    { src: '/img/hero-sillones.webp', movil: '/img/hero-sillones-800.webp', tableta: '/img/hero-sillones-1200.webp', alt: `Butacas de cine rojas de época en el almacén de ${BRAND.nombreCorto}` },
    { src: '/img/hero-showroom.webp', movil: '/img/hero-showroom-800.webp', alt: `Rincón de showroom con sofás y decoración en ${BRAND.nombreCorto}` },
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
    const [categorias, setCategorias] = useState([]);
    const [destacados, setDestacados] = useState([]);
    const [loading, setLoading] = useState(true);
    const [heroSlide, setHeroSlide] = useState(0);
    const [heroPedidas, setHeroPedidas] = useState(() => new Set([0]));
    const galleryRef = useScrollReveal();
    const sustainabilityRef = useScrollReveal();
    const sliderRef = useRef(null);
    const slides = HERO_SLIDES;
    const totalSlides = slides.length;
    const categoriasGenerales = categorias.filter(cat => !cat.categoria_padre_id);

    const desplazarCategorias = (direccion) => {
        sliderRef.current?.scrollBy({ left: direccion * 280, behavior: 'smooth' });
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
                if (ids.length > 0) {
                    const todos = await getMuebles();
                    const porId = new Map((Array.isArray(todos) ? todos : []).map(m => [String(m.id), m]));
                    elegidas = ids.map(id => porId.get(id)).filter(Boolean);
                }
                if (elegidas.length > 0) {
                    setDestacados(elegidas);
                } else {
                    const recientes = await getMuebles({ limit: 4 });
                    setDestacados(Array.isArray(recientes) ? recientes : []);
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

    return (
        <>
            <Seo
                title={`${BRAND.nombre} · Muebles vintage y alquiler`}
                description={DESCRIPCION_PORTADA}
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
                        {DESCRIPCION_PORTADA}
                    </p>
                    {/* Los dos caminos de Nave 5: piezas para casa y piezas para producciones. */}
                    <div className="hero-acciones">
                        <Link to="/catalogo" className="btn-hero-black">Ver catálogo</Link>
                        <Link to={RUTA_ALQUILER} className="btn-hero-outline">Alquilar para rodajes</Link>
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
                                alt={slide.alt}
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
                                aria-label={`Ver foto ${i + 1} de ${totalSlides}`}
                                aria-current={i === heroSlide}
                                onClick={() => setHeroSlide(i)}
                            />
                        ))}
                    </div>
                    )}
                </div>
            </section>

            <div className="home-page">
                {/* SLIDER DE CATEGORÍAS REALES */}
                <section className="home-slider-section">
                    <div className="home-slider-header">
                        <h2 className="home-section-title">Compra por categoría</h2>
                        {categoriasGenerales.length > 0 && (
                            <div className="home-slider-arrows">
                                <button
                                    type="button"
                                    className="home-slider-arrow"
                                    aria-label="Categorías anteriores"
                                    onClick={() => desplazarCategorias(-1)}
                                >
                                    ‹
                                </button>
                                <button
                                    type="button"
                                    className="home-slider-arrow"
                                    aria-label="Siguientes categorías"
                                    onClick={() => desplazarCategorias(1)}
                                >
                                    ›
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="home-slider-wrapper">
                        <div className="category-horizontal-slider" ref={sliderRef}>
                            {categoriasGenerales.map(cat => (
                                // Un enlace, no un div con onClick: se llega con el teclado y se puede abrir en otra
                                // pestaña. La foto no repite el nombre (alt vacío): ya lo dice la etiqueta.
                                <Link
                                    key={cat.id}
                                    to={`/catalogo?categoria=${cat.nombre}`}
                                    className="slider-item-circle"
                                >
                                    <div className="circle-wrapper">
                                        {cat.imagen_url ? (
                                            <img src={cat.imagen_url} alt="" loading="lazy" decoding="async" />
                                        ) : (
                                            <span className="circle-fallback" aria-hidden="true">
                                                {(cat.nombre || '').slice(0, 2).toUpperCase()}
                                            </span>
                                        )}
                                    </div>
                                    <span className="circle-label">{cat.nombre}</span>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>

                {/* FEED DE PIEZAS DESTACADAS */}
                <section className="home-featured-section">
                    <div className="featured-header-flex">
                        <h2 className="home-section-title">Piezas destacadas</h2>
                        <Link to="/catalogo" className="link-underline-clean">Ver catálogo completo →</Link>
                    </div>

                    {loading ? (
                        <div className="home-products-grid" role="status" aria-label="Cargando piezas">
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
                            alt={`Espacio decorativo en ${BRAND.nombre}`}
                            className="gallery-img"
                            loading="lazy"
                            decoding="async"
                        />
                        <div className="gallery-text-block">
                            <p>
                                Espacios que inspiran. Comparte tu rincón con el hashtag{' '}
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
                            alt={`Detalle de muebles restaurados en ${BRAND.nombre}`}
                            className="gallery-img"
                            loading="lazy"
                            decoding="async"
                        />
                        {fotosGaleria.length >= 3 && (
                            <img
                                src={fotosGaleria[2]}
                                srcSet={srcSetGaleria(fotosGaleria[2])}
                                sizes={sizesGaleria}
                                alt={`Ambiente singular en ${BRAND.nombre}`}
                                className="gallery-img"
                                loading="lazy"
                                decoding="async"
                            />
                        )}
                    </div>
                </section>

                {/* CÓMO FUNCIONA NAVE 5 */}
                <section className="home-steps-section" aria-labelledby="home-steps-title">
                    <div className="home-steps-head">
                        <span className="home-steps-eyebrow">De nuestro almacén a tu proyecto</span>
                        <h2 id="home-steps-title" className="home-section-title">Cómo funciona Nave 5</h2>
                    </div>
                    <div className="home-steps-grid">
                        <article className="home-step-card">
                            <span className="home-step-num">01</span>
                            <h3>Explora el catálogo</h3>
                            <p>Filtra por categoría, referencia o disponibilidad y guarda tus favoritas en tu selección.</p>
                        </article>
                        <article className="home-step-card">
                            <span className="home-step-num">02</span>
                            <h3>Visita el almacén o reserva</h3>
                            <p>Ven a ver las piezas bajo cita previa en Barcelona o consulta fechas de alquiler directamente.</p>
                        </article>
                        <article className="home-step-card">
                            <span className="home-step-num">03</span>
                            <h3>Compra o alquiler para rodajes</h3>
                            <p>Gestionamos compra directa, envío especializado y alquiler por días para producciones y eventos.</p>
                        </article>
                    </div>
                </section>

                {/* SEGUNDA VIDA */}
                <section className="home-sustainability reveal-init" ref={sustainabilityRef}>
                    <div className="sustainability-layout">
                        <div className="sustainability-content">
                            <h2>El mueble más sostenible es el que ya existe</h2>
                            <p>No fabricamos nada nuevo. Rescatamos piezas con décadas de historia y las restauramos a mano, con aceites naturales y cera de abejas, para que sigan muchos años más.</p>
                        </div>
                    </div>
                </section>
            </div>
        </>
    );
}