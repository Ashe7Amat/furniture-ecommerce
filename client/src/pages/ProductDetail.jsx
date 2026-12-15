import { useEffect, useState, useContext, lazy, Suspense, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import { descripcionParaMeta } from '../utils/descripcionMeta';
import { productoJsonLd, migasJsonLd, urlDeFicha } from '../utils/datosEstructurados';
import { extraerIdDeSlug, rutaMueble } from '../utils/slugMueble';
import {
  getMuebleById,
  getMuebles,
  getDisponibilidad,
  crearAlertaDisponibilidad
} from '../services/api';
import { CartContext, MAX_PIEZAS_CESTA } from '../context/CartContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import { formatPrice, textoPrecio, tienePrecio } from '../utils/format';
import { rutaPreguntarPorPieza } from '../utils/preguntarPorPieza';
import { comprasActivas } from '../utils/compras';
import { PLACEHOLDER_IMG, obtenerVariantesWebp } from '../utils/images';
import { trackEvent } from '../utils/analytics';
import { compartirPieza, urlWhatsappPieza } from '../utils/compartir';
import { abrirFichaPdf } from '../utils/fichaPdf';
import { BRAND } from '../theme/brand.config';
import '../styles/ProductDetail.css';
import ReferenciaProducto from '../components/ReferenciaProducto';
import ModalContacto from '../components/ModalContacto';
import ProductCard from '../components/ProductCard';
import ImageLightbox from '../components/ImageLightbox';
import EscalaVisual from '../components/EscalaVisual';
import VistosRecientemente from '../components/VistosRecientemente';
import { registrarVistoRecientemente } from '../utils/vistosRecientemente';
import { reservasActivas, sumarDias, fechaSinDia, eurosDeCentimos } from '../utils/reservas';
import { extraerMedidas } from '../utils/medidas';
import { calcularPasoMinimo } from '../utils/pasoMinimo';

// Reservas por fechas (docs/reservas-diseno.md, 6.2): el calendario y el paso de confirmación solo se
// descargan si el interruptor está encendido y la pieza se puede alquilar.
const PanelReserva = lazy(() => import('../components/reservas/PanelReserva'));
// Modo admin (BarraAdmin.jsx): solo se descarga con la sesión de un administrador.
const BarraAdmin = lazy(() => import('../components/BarraAdmin'));

// Hasta qué día tiene reservas una pieza que no se puede comprar por ellas: el día antes del primero
// libre (`comprable_desde`, 7.1).
const textoReservasHasta = (comprableDesde, lang, t) =>
  comprableDesde
    ? t('product.reservasHasta', { fecha: fechaSinDia(sumarDias(comprableDesde, -1), lang) })
    : t('product.reservasActivas');

const ProductDetail = () => {
  const { id: paramId } = useParams();
  const id = extraerIdDeSlug(paramId);
  const navigate = useNavigate();
  const { addToCart, cestaLlena } = useContext(CartContext);
  const { favorites, toggleFavorite } = useContext(FavoritesContext);
  const esAdmin = useContext(AuthContext)?.user?.rol === 'admin';
  const toastCtx = useContext(ToastContext);
  const { lang, t } = useIdioma();
  const [mueble, setMueble] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mainImage, setMainImage] = useState('');
  const [openAccordion, setOpenAccordion] = useState('');
  const [modalidad, setModalidad] = useState('compra');
  const [cantidad, setCantidad] = useState(1);
  const [modalContactoAbierto, setModalContactoAbierto] = useState(false);
  const [lightboxAbierto, setLightboxAbierto] = useState(false);
  const [relacionados, setRelacionados] = useState([]);
  const [compartidoMsg, setCompartidoMsg] = useState('');
  const [fichaSinPrecio, setFichaSinPrecio] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const [alertaEmail, setAlertaEmail] = useState('');
  const [alertaWeb, setAlertaWeb] = useState('');
  const [alertaEstado, setAlertaEstado] = useState('idle');
  const [alertaMsg, setAlertaMsg] = useState('');
  const ctaRef = useRef(null);
  const touchStartRef = useRef(null);

  const conReservas = reservasActivas();
  const [disponibilidad, setDisponibilidad] = useState({ para: null });
  const [recargas, setRecargas] = useState(0);
  const muebleId = mueble?.id;

  useEffect(() => {
    setAlertaEmail('');
    setAlertaWeb('');
    setAlertaEstado('idle');
    setAlertaMsg('');
  }, [id]);

  useEffect(() => {
    const fetchMueble = async () => {
      setLoading(true);
      try {
        const data = await getMuebleById(id);
        if (data) {
          setMueble(data);
          setMainImage(data.imagenes && data.imagenes.length > 0 
            ? data.imagenes[0] 
            : PLACEHOLDER_IMG);
          setModalidad(data.precio_venta ? 'compra' : 'alquiler');
          setCantidad(1);
          registrarVistoRecientemente(data.id);
          trackEvent('view_item', {
            item_id: data.id,
            item_name: data.nombre,
            item_category: data.categoria || ''
          });
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchMueble();
  }, [id]);

  useEffect(() => {
    if (!conReservas || !muebleId) return undefined;
    let vigente = true;
    const peticion = getDisponibilidad(muebleId);
    if (!peticion || typeof peticion.then !== 'function') return undefined;
    peticion.then(({ data } = {}) => {
      if (!vigente) return;
      setDisponibilidad((anterior) =>
        data
          ? { para: muebleId, estado: 'lista', datos: data }
          : anterior.para === muebleId
            ? anterior
            : { para: muebleId, estado: 'fallo' }
      );
    }).catch(() => {
      if (!vigente) return;
      setDisponibilidad((anterior) =>
        anterior.para === muebleId ? anterior : { para: muebleId, estado: 'fallo' }
      );
    });
    return () => {
      vigente = false;
    };
  }, [conReservas, muebleId, recargas]);

  // Piezas relacionadas de la misma categoría (carga secundaria sin bloquear la ficha)
  useEffect(() => {
    if (!mueble?.id || !mueble?.categoria) {
      setRelacionados([]);
      return undefined;
    }
    let activo = true;
    Promise.resolve(getMuebles())
      .then((lista) => {
        if (!activo || !Array.isArray(lista)) return;
        const cat = mueble.categoria.toLowerCase();
        const candidatos = lista
          .filter((m) => m.id !== mueble.id && m.categoria && m.categoria.toLowerCase() === cat)
          .sort((a, b) => {
            const dispA = !a.estado || a.estado === 'disponible' ? 0 : 1;
            const dispB = !b.estado || b.estado === 'disponible' ? 0 : 1;
            return dispA - dispB;
          });
        setRelacionados(candidatos.slice(0, 4));
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [mueble?.id, mueble?.categoria]);

  // Barra sticky inferior al perder de vista el CTA principal
  useEffect(() => {
    if (!ctaRef.current) return undefined;

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        ([entry]) => {
          const rect = entry.boundingClientRect;
          const yaPasoElCta = rect.top < 0;
          setStickyVisible(!entry.isIntersecting && yaPasoElCta);
        },
        { threshold: 0 }
      );
      observer.observe(ctaRef.current);
      return () => observer.disconnect();
    }

    const onScroll = () => {
      if (!ctaRef.current) return;
      const rect = ctaRef.current.getBoundingClientRect();
      setStickyVisible(rect.bottom < 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [mueble]);

  // Coordinación con modo admin: registrar altura de barra sticky para no solapar
  useEffect(() => {
    const raiz = document.documentElement.style;
    if (stickyVisible) {
      raiz.setProperty('--alto-barra-sticky', '72px');
    } else {
      raiz.removeProperty('--alto-barra-sticky');
    }
    return () => {
      raiz.removeProperty('--alto-barra-sticky');
    };
  }, [stickyVisible]);

  const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);
  const descripcionPieza = traducirCampoMueble(mueble, 'descripcion', lang);
  const categoriaPieza = traducirCampoMueble(mueble, 'categoria', lang);

  // Datos estructurados de la ficha (SEO del catálogo, 28 oct 2026): sin oferta mientras los precios
  // estén ocultos. Antes iba una oferta con precio 0, que Google tomaba como «gratis».
  const jsonLdFicha = mueble
    ? { '@context': 'https://schema.org', '@graph': [productoJsonLd(mueble), migasJsonLd(mueble)] }
    : null;

  useDocumentMeta({
    title: nombrePieza,
    description: mueble ? descripcionParaMeta({ ...mueble, nombre: nombrePieza, descripcion: descripcionPieza }) : undefined,
    image: mueble?.imagenes?.[0],
    url: mueble ? rutaMueble(mueble) : undefined,
    canonical: mueble ? rutaMueble(mueble) : undefined,
    jsonLd: jsonLdFicha
  });

  if (loading) {
    return (
      <div className="pd-container pd-skeleton" aria-busy="true">
        <div className="pd-top-nav">
          <span className="pd-back-link" style={{ visibility: 'hidden' }}>&larr; {t('product.volverColeccion')}</span>
        </div>
        <div className="pd-grid">
          <div className="pd-gallery">
            <div className="pd-main-image-wrapper">
              <div className="pd-loader" role="status" aria-label={t('product.cargandoPieza')}></div>
            </div>
          </div>
          <div className="pd-info">
            <div className="pd-skeleton-header">
              <div className="pd-skeleton-line pd-skeleton-ref"></div>
              <div className="pd-skeleton-line pd-skeleton-title"></div>
              <div className="pd-skeleton-line pd-skeleton-price"></div>
            </div>
            <div className="pd-skeleton-block"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!mueble) {
    return (
      <div className="pd-error-container">
        <h2>{t('product.noEncontrada')}</h2>
        <button onClick={() => navigate('/')} className="pd-btn-back">{t('product.volverCatalogo')}</button>
      </div>
    );
  }

  const handleEnviarAlerta = async (e) => {
    e.preventDefault();
    const correo = alertaEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      setAlertaEstado('error');
      setAlertaMsg(t('product.alertaEmailInvalido'));
      return;
    }
    setAlertaEstado('sending');
    setAlertaMsg('');
    const res = await crearAlertaDisponibilidad({
      mueble_id: mueble.id,
      email: correo,
      web: alertaWeb
    });
    if (res?.error) {
      setAlertaEstado('error');
      setAlertaMsg(lang === 'es' ? (res.error || t('product.alertaError')) : t('product.alertaError'));
      return;
    }
    setAlertaEstado('sent');
    setAlertaMsg(lang === 'es' ? (res?.message || t('product.alertaApuntado')) : t('product.alertaApuntado'));
    setAlertaEmail('');
  };

  const toggleAccordion = (section) => {
    setOpenAccordion(openAccordion === section ? '' : section);
  };

  const handleAddToCart = () => {
    const mod = conReservas ? 'compra' : modalidad;
    if (cantidad > 1) {
      addToCart(mueble, mod, cantidad);
    } else {
      addToCart(mueble, mod);
    }
  };

  const handleCompartir = async () => {
    const resultado = await compartirPieza({
      titulo: nombrePieza,
      texto: descripcionPieza || nombrePieza,
      url: urlDeFicha(mueble)
    });
    if (resultado === 'copiado') {
      setCompartidoMsg(t('product.enlaceCopiado'));
      toastCtx?.showToast?.(t('product.enlaceCopiadoToast'), 'success');
      setTimeout(() => setCompartidoMsg(''), 2500);
    } else if (resultado === 'error') {
      toastCtx?.showToast?.(t('product.errorCompartirToast'), 'warning');
    }
  };

  // Con la compra online apagada (VITE_COMPRAS_ACTIVAS), el precio se ve pero el botón de la cesta
  // se cambia por "Solicitar información", igual que una pieza sin precio.
  const compraCerrada = tienePrecio(mueble) && !comprasActivas();
  const preguntar =
    mueble.estado !== 'vendido' && mueble.estado !== 'alquilado' && (!tienePrecio(mueble) || compraCerrada);

  const disp = conReservas && disponibilidad.para === mueble.id ? disponibilidad : null;
  const datosDisp = disp?.estado === 'lista' ? disp.datos : null;
  const alquiladaAMano = conReservas && mueble.estado === 'alquilado';
  const conCalendario = Boolean(
    datosDisp?.alquilable && datosDisp.precio_dia_centimos != null && mueble.estado !== 'alquilado'
  );

  const datosDispNormalizados = datosDisp ? {
    ...datosDisp,
    precio_dia_centimos: datosDisp.precio_dia_centimos ?? (mueble.precio_alquiler_dia ? Math.round(Number(mueble.precio_alquiler_dia) * 100) : null)
  } : null;

  const bloqueadaPorReservas =
    datosDisp?.comprable === false && datosDisp.motivo_no_comprable === 'reservas_activas';
  const noComprable = datosDisp?.comprable === false;
  const vendidaEnCalendario = datosDisp?.motivo_no_comprable === 'vendida';
  const sinCompra = conReservas && !mueble.precio_venta && mueble.estado !== 'vendido' && mueble.estado !== 'alquilado';

  const irAReservas = (e) => {
    const destino = document.getElementById('pd-reservas');
    if (destino && typeof destino.scrollIntoView === 'function') {
      e?.preventDefault?.();
      const reducido =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      destino.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const medidasExtraidas = mueble.medidas?.trim() || extraerMedidas(mueble.descripcion);
  const pasoMinimo = calcularPasoMinimo(mueble.medidas, mueble.descripcion);
  const materialTexto = traducirCampoMueble(mueble, 'material', lang)?.trim() || '';
  const epocaTexto = traducirCampoMueble(mueble, 'epoca', lang)?.trim() || '';
  const stockDisponible =
    mueble.stock != null ? Math.max(0, Number(mueble.stock)) : (mueble.estado === 'vendido' ? 0 : 1);
  const maxCantidad = Math.max(1, stockDisponible);
  const disponibilidadTexto =
    mueble.estado === 'vendido' || vendidaEnCalendario || stockDisponible === 0
      ? t('product.agotado')
      : mueble.estado === 'alquilado'
        ? t('product.actualmenteAlquilado')
        : stockDisponible > 1
          ? t('product.disponibleUnidades', { count: stockDisponible })
          : t('product.disponible');

  const listaImagenes =
    Array.isArray(mueble.imagenes) && mueble.imagenes.length > 0
      ? mueble.imagenes
      : [mainImage || PLACEHOLDER_IMG];
  const indiceFotoActual = Math.max(0, listaImagenes.indexOf(mainImage));
  const tieneMultiplesFotos = listaImagenes.length > 1;
  const irFotoAnterior = () =>
    setMainImage(listaImagenes[(indiceFotoActual - 1 + listaImagenes.length) % listaImagenes.length]);
  const irFotoSiguiente = () =>
    setMainImage(listaImagenes[(indiceFotoActual + 1) % listaImagenes.length]);

  const handleTouchStart = (e) => {
    if (!tieneMultiplesFotos || e.touches?.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
  };

  const handleTouchEnd = (e) => {
    const inicio = touchStartRef.current;
    touchStartRef.current = null;
    if (!inicio || !tieneMultiplesFotos) return;
    const toque = e.changedTouches?.[0];
    if (!toque) return;
    const dx = toque.clientX - inicio.x;
    const dy = toque.clientY - inicio.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) irFotoSiguiente();
      else irFotoAnterior();
    }
  };

  const handleGalleryKeyDown = (e) => {
    if (!tieneMultiplesFotos || lightboxAbierto) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      irFotoAnterior();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      irFotoSiguiente();
    }
  };

  const handleFichaPdf = () => {
    abrirFichaPdf(mueble, BRAND, { ocultarPrecios: fichaSinPrecio, lang });
    toastCtx?.showToast?.(t('product.fichaPdfGenerada'), 'success');
  };

  const tieneBannerEstado = mueble.estado === 'vendido' || mueble.estado === 'alquilado';

  return (
    <div className={`pd-container ${esAdmin ? 'con-barra-admin' : ''} ${stickyVisible ? 'con-barra-sticky' : ''}`}>
      {esAdmin && (
        <Suspense fallback={null}>
          <BarraAdmin
            mueble={mueble}
            onEstadoCambiado={(estado) => {
              setMueble((actual) => ({ ...actual, estado }));
              setRecargas((n) => n + 1);
            }}
          />
        </Suspense>
      )}

      {/* Navegación superior con botón volver */}
      <div className="pd-top-nav">
        <button onClick={() => navigate(-1)} className="pd-back-link" aria-label={t('product.volverColeccion')}>
          &larr; {t('product.volverColeccion')}
        </button>
      </div>

      <div className="pd-grid">
        {/* COLUMNA IZQUIERDA (60%): GALERÍA DE FOTOS */}
        <div className="pd-gallery" onKeyDown={handleGalleryKeyDown}>
          <div
            className={`pd-main-image-wrapper${tieneBannerEstado ? ' pd-main-image-wrapper--con-banner' : ''}`}
            tabIndex={tieneMultiplesFotos ? 0 : undefined}
            role={tieneMultiplesFotos ? 'region' : undefined}
            aria-label={tieneMultiplesFotos ? t('product.galeriaAria') : undefined}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* <picture> solo se renderiza cuando las variantes .webp existen en el bucket.
                Mientras no se haya ejecutado npm run images:optimize, usar <img> plano evita CLS por 400s. */}
            {(() => {
              const usarPictureWebp = typeof import.meta !== 'undefined' && import.meta.env?.VITE_WEBP_OPTIMIZADAS === 'true';
              const variantesWebp = usarPictureWebp ? obtenerVariantesWebp(mainImage) : null;
              if (usarPictureWebp && variantesWebp) {
                return (
                  <picture className="pd-main-image-picture">
                    <source
                      type="image/webp"
                      srcSet={variantesWebp.srcset}
                      sizes="(max-width: 768px) 100vw, 600px"
                    />
                    <img
                      key={mainImage}
                      src={mainImage}
                      alt={nombrePieza}
                      width="600"
                      height="600"
                      className={`pd-main-image ${mueble.estado === 'vendido' ? 'pd-main-image--sold' : ''}`}
                      onClick={() => setLightboxAbierto(true)}
                      decoding="async"
                      loading="eager"
                      // React 18 solo reconoce la grafía en minúsculas: con "fetchPriority" avisa de
                      // prop desconocida. ESLint (react/no-unknown-property) espera la de React 19.
                      // eslint-disable-next-line react/no-unknown-property
                      fetchpriority="high"
                    />
                  </picture>
                );
              }
              return (
                <img
                  key={mainImage}
                  src={mainImage}
                  alt={nombrePieza}
                  width="600"
                  height="600"
                  className={`pd-main-image ${mueble.estado === 'vendido' ? 'pd-main-image--sold' : ''}`}
                  onClick={() => setLightboxAbierto(true)}
                  decoding="async"
                  loading="eager"
                  // React 18 solo reconoce la grafía en minúsculas: con "fetchPriority" avisa de
                  // prop desconocida. ESLint (react/no-unknown-property) espera la de React 19.
                  // eslint-disable-next-line react/no-unknown-property
                  fetchpriority="high"
                />
              );
            })()}
            {tieneMultiplesFotos && (
              <>
                <span className="pd-photo-counter" aria-hidden="true">
                  {indiceFotoActual + 1} / {listaImagenes.length}
                </span>
                <button
                  type="button"
                  className="pd-gallery-nav pd-gallery-nav--prev"
                  onClick={irFotoAnterior}
                  aria-label={t('lightbox.anterior')}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="pd-gallery-nav pd-gallery-nav--next"
                  onClick={irFotoSiguiente}
                  aria-label={t('lightbox.siguiente')}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </>
            )}
            {mueble.estado === 'vendido' && <div className="pd-status-banner sold">{t('product.vendido')}</div>}
            {mueble.estado === 'alquilado' && <div className="pd-status-banner rented">{t('product.alquilado')}</div>}
            <button
              type="button"
              className="pd-zoom-btn"
              onClick={() => setLightboxAbierto(true)}
              aria-label={t('product.ampliarImagen')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                <line x1="11" y1="8" x2="11" y2="14" />
                <line x1="8" y1="11" x2="14" y2="11" />
              </svg>
            </button>
          </div>

          {mueble.imagenes && mueble.imagenes.length > 1 && (
            <div className="pd-thumbnails" aria-label={t('lightbox.miniaturasAria')}>
              {mueble.imagenes.map((img, index) => {
                const usarPictureWebp = typeof import.meta !== 'undefined' && import.meta.env?.VITE_WEBP_OPTIMIZADAS === 'true';
                const variantesThumb = usarPictureWebp ? obtenerVariantesWebp(img) : null;
                return (
                  <button 
                    key={index} 
                    className={`pd-thumbnail-btn ${mainImage === img ? 'active' : ''}`}
                    onClick={() => setMainImage(img)}
                    aria-label={t('product.verImagenN', { n: index + 1 })}
                  >
                    {usarPictureWebp && variantesThumb ? (
                      <picture className="pd-thumbnail-picture">
                        <source
                          type="image/webp"
                          srcSet={`${variantesThumb.w400} 400w`}
                          sizes="80px"
                        />
                        <img
                          src={img}
                          alt={t('product.fotoDeTotal', { nombre: nombrePieza, n: index + 1, total: mueble.imagenes.length })}
                          className="pd-thumbnail-img"
                          width="80"
                          height="80"
                          loading="lazy"
                          decoding="async"
                          // eslint-disable-next-line react/no-unknown-property
                          fetchpriority="low"
                        />
                      </picture>
                    ) : (
                      <img
                        src={img}
                        alt={t('product.fotoDeTotal', { nombre: nombrePieza, n: index + 1, total: mueble.imagenes.length })}
                        className="pd-thumbnail-img"
                        width="80"
                        height="80"
                        loading="lazy"
                        decoding="async"
                        // eslint-disable-next-line react/no-unknown-property
                        fetchpriority="low"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA (40%): INFORMACIÓN Y ACCIONES */}
        <div className="pd-info">
          {/* Breadcrumbs */}
          <nav className="pd-breadcrumbs" aria-label={t('product.migasAria')}>
            <Link to="/" className="pd-breadcrumb-link">{t('product.inicio')}</Link>
            <span className="pd-breadcrumb-sep">/</span>
            <Link to="/catalogo" className="pd-breadcrumb-link">{t('product.catalogo')}</Link>
            {mueble.categoria && (
              <>
                <span className="pd-breadcrumb-sep">/</span>
                <Link
                  to={`/catalogo?categoria=${encodeURIComponent(mueble.categoria)}`}
                  className="pd-breadcrumb-link"
                >
                  {categoriaPieza}
                </Link>
              </>
            )}
          </nav>

          {/* Título Enorme y Favoritos */}
          <div className="pd-title-header">
            <h1 className="pd-title font-display">{nombrePieza}</h1>
            <button 
              className="pd-fav-btn" 
              onClick={() => toggleFavorite(mueble.id)} 
              aria-label={t('product.anadirFavoritos')}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill={favorites.includes(mueble.id) ? "var(--accent-color)" : "none"} stroke={favorites.includes(mueble.id) ? "var(--accent-color)" : "currentColor"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </button>
          </div>

          {/* Referencia pequeña debajo del título */}
          <ReferenciaProducto referencia={mueble.referencia} className="pd-ref ref-producto--etiqueta" />

          {/* Precio si está activo o texto configurado + acceso rápido al alquiler si también es alquilable */}
          <div className="pd-price-row">
            <p className="pd-price font-display">{textoPrecio(mueble, lang)}</p>
            {conCalendario && !sinCompra && datosDispNormalizados?.precio_dia_centimos != null && (
              <a href="#pd-reservas" className="pd-rental-jump" onClick={irAReservas}>
                <span>
                  {t('product.alquilerDesde', {
                    precio: eurosDeCentimos(datosDispNormalizados.precio_dia_centimos)
                  })}
                </span>
                <span aria-hidden="true">↓</span>
              </a>
            )}
          </div>

          {/* CTA Principal */}
          <div className="pd-actions-form" ref={ctaRef}>
            {mueble.estado === 'vendido' || vendidaEnCalendario ? (
              <button className="pd-cta-btn pd-cta-sold" disabled>
                {t('product.agotado')}
              </button>
            ) : mueble.estado === 'alquilado' ? (
              <>
                <button className="pd-cta-btn pd-cta-rented" disabled>
                  {t('product.actualmenteAlquilado')}
                </button>
                {alquiladaAMano && (
                  <p className="pd-aviso-reservas">
                    {t('product.alquiladaAviso')}{' '}
                    <Link to={rutaPreguntarPorPieza(mueble)}>{t('product.preguntarPorPieza')}</Link>
                  </p>
                )}
                <div className="pd-alerta-disponibilidad">
                  <p className="pd-alerta-titulo">{t('product.alertaTitulo')}</p>
                  {alertaEstado === 'sent' ? (
                    <p className="pd-alerta-feedback pd-alerta-feedback--ok" role="status">
                      {alertaMsg}
                    </p>
                  ) : (
                    <form className="pd-alerta-form" onSubmit={handleEnviarAlerta} noValidate>
                      <input
                        type="text"
                        name="web"
                        value={alertaWeb}
                        onChange={(e) => setAlertaWeb(e.target.value)}
                        autoComplete="off"
                        tabIndex={-1}
                        aria-hidden="true"
                        className="pd-alerta-honeypot"
                      />
                      <label htmlFor="pd-alerta-email" className="pd-alerta-sr-only">
                        {t('product.alertaEmailAria')}
                      </label>
                      <input
                        id="pd-alerta-email"
                        type="email"
                        className="pd-alerta-input"
                        placeholder="tu@email.com"
                        value={alertaEmail}
                        onChange={(e) => setAlertaEmail(e.target.value)}
                        disabled={alertaEstado === 'sending'}
                        required
                      />
                      <button
                        type="submit"
                        className="pd-alerta-btn"
                        disabled={alertaEstado === 'sending'}
                      >
                        {alertaEstado === 'sending' ? t('product.alertaEnviando') : t('product.alertaAvisarme')}
                      </button>
                    </form>
                  )}
                  {alertaEstado === 'error' && (
                    <p className="pd-alerta-feedback pd-alerta-feedback--error" role="alert">
                      {alertaMsg}
                    </p>
                  )}
                </div>
              </>
            ) : preguntar ? (
              <>
                <button
                  type="button"
                  className="pd-cta-btn pd-cta-solicitar"
                  onClick={() => setModalContactoAbierto(true)}
                >
                  {t('product.solicitarInfo')}
                </button>
                {compraCerrada && <p className="pd-aviso-reservas">{t('product.compraOnlinePronto')}</p>}
              </>
            ) : sinCompra ? (
              disp && !conCalendario && (
                <button
                  type="button"
                  className="pd-cta-btn pd-cta-solicitar"
                  onClick={() => setModalContactoAbierto(true)}
                >
                  {t('product.solicitarInfo')}
                </button>
              )
            ) : (
              <>
                {!conReservas && (
                  <div className="pd-options-wrapper" role="group" aria-labelledby="pd-modalidad-titulo">
                    <span className="pd-label" id="pd-modalidad-titulo">{t('product.modalidad')}</span>
                    <div className="pd-options-grid">
                      <button 
                        className={`pd-option-btn ${modalidad === 'compra' ? 'active' : ''}`}
                        disabled={mueble.estado === 'vendido'}
                        aria-pressed={modalidad === 'compra'}
                        onClick={() => setModalidad('compra')}
                      >
                        <span className="pd-opt-title">{t('product.comprar')}</span>
                        {mueble.precio_venta && <span className="pd-opt-price">{formatPrice(mueble.precio_venta)} €</span>}
                      </button>
                      <button 
                        className={`pd-option-btn outline ${modalidad === 'alquiler' ? 'active' : ''}`}
                        disabled={!mueble.precio_alquiler_dia || mueble.estado === 'vendido'}
                        aria-pressed={modalidad === 'alquiler'}
                        onClick={() => setModalidad('alquiler')}
                      >
                        <span className="pd-opt-title">{t('product.alquilarDias')}</span>
                        {mueble.precio_alquiler_dia ? <span className="pd-opt-price">{t('header.precioDia', { precio: formatPrice(mueble.precio_alquiler_dia) })}</span> : <span className="pd-opt-price">{t('product.noDisponible')}</span>}
                      </button>
                    </div>
                  </div>
                )}

                {/* H53: "Cantidad" y "Modalidad" titulan un grupo de botones, no un campo: role="group" con
                    aria-labelledby, en vez de un <label> sin campo al que apuntar. */}
                <div className="pd-buy-primary-row">
                  <div className="pd-quantity-wrapper" role="group" aria-labelledby="pd-cantidad-titulo">
                    <span className="pd-label" id="pd-cantidad-titulo">{t('product.cantidad')}</span>
                    <div className="pd-quantity-row">
                      <div className="pd-quantity-selector">
                        <button
                          type="button"
                          className="pd-qty-btn"
                          aria-label={t('product.reducirCantidad')}
                          disabled={cantidad <= 1 || stockDisponible <= 1}
                          onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                        >
                          −
                        </button>
                        <span className="pd-qty-val">{cantidad}</span>
                        <button
                          type="button"
                          className="pd-qty-btn"
                          aria-label={t('product.aumentarCantidad')}
                          disabled={cantidad >= maxCantidad}
                          onClick={() => setCantidad((c) => Math.min(maxCantidad, c + 1))}
                        >
                          +
                        </button>
                      </div>
                      {stockDisponible > 1 && (
                        <span className="pd-stock-hint">{t('product.disponiblesStock', { count: stockDisponible })}</span>
                      )}
                    </div>
                  </div>

                  <button 
                    className="pd-cta-btn pd-cta-comprar" 
                    disabled={mueble.estado === 'vendido' || mueble.estado === 'alquilado' || cestaLlena || noComprable}
                    onClick={handleAddToCart}
                    aria-describedby={bloqueadaPorReservas ? 'pd-aviso-reservas' : undefined}
                  >
                    {cestaLlena ? t('product.cestaLlena') : t('product.anadirCesta')}
                  </button>
                </div>

                <button
                  type="button"
                  className="pd-cta-btn pd-cta-secondary"
                  onClick={() => setModalContactoAbierto(true)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  {t('product.solicitarInfo')}
                </button>

                {cestaLlena && mueble.estado !== 'vendido' && mueble.estado !== 'alquilado' && (
                  <p className="pd-cesta-llena" role="status">{t('cart.cestaLlena', { max: MAX_PIEZAS_CESTA })}</p>
                )}
                {bloqueadaPorReservas && (
                  <p id="pd-aviso-reservas" className="pd-aviso-reservas">
                    {textoReservasHasta(datosDisp.comprable_desde, lang, t)} {t('product.reservasPreguntar')}{' '}
                    <Link to={rutaPreguntarPorPieza(mueble)}>{t('product.preguntarPorPieza')}</Link>
                  </p>
                )}
                {alquiladaAMano && (
                  <p className="pd-aviso-reservas">
                    {t('product.alquiladaAviso')}{' '}
                    <Link to={rutaPreguntarPorPieza(mueble)}>{t('product.preguntarPorPieza')}</Link>
                  </p>
                )}
              </>
            )}
          </div>

          <div className="pd-share-row">
            <button type="button" className="pd-share-btn" onClick={handleCompartir}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              {compartidoMsg || t('product.compartir')}
            </button>
            <a
              href={urlWhatsappPieza(mueble, { lang })}
              target="_blank"
              rel="noopener noreferrer"
              className="pd-share-btn pd-whatsapp-btn"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              WhatsApp
            </a>
          </div>

          <div className="pd-pdf-row">
            <button type="button" className="pd-share-btn pd-pdf-btn" onClick={handleFichaPdf}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <polyline points="9 15 12 18 15 15" />
              </svg>
              {t('product.fichaPdf')}
            </button>
            <label className="pd-pdf-toggle">
              <input
                type="checkbox"
                checked={fichaSinPrecio}
                onChange={(e) => setFichaSinPrecio(e.target.checked)}
              />
              <span>{t('product.fichaPdfSinPrecio')}</span>
            </label>
          </div>

          {/* Iconos de confianza */}
          <div className="pd-trust-badges">
            <div className="pd-trust-badge">
              <div className="pd-trust-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </div>
              <div className="pd-trust-content">
                <strong className="pd-trust-title">{t('product.restauradoTitulo')}</strong>
                <span className="pd-trust-desc">{t('product.restauradoDesc')}</span>
              </div>
            </div>

            <div className="pd-trust-badge">
              <div className="pd-trust-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="3" width="15" height="13" />
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
              <div className="pd-trust-content">
                <strong className="pd-trust-title">{t('product.envioDesde')}</strong>
                <span className="pd-trust-desc">{t('product.envioDesc')}</span>
              </div>
            </div>
          </div>

          {/* En piezas solo alquiler, el calendario va aquí arriba junto a la galería */}
          {conCalendario && sinCompra && (
            <Suspense fallback={null}>
              <PanelReserva
                key={mueble.id}
                mueble={mueble}
                disponibilidad={datosDispNormalizados}
                onRecargar={() => setRecargas((n) => n + 1)}
                precioEnCabecera
              />
            </Suspense>
          )}

          {/* Descripción con tipografía refinada e interlineado */}
          <div className="pd-description">
            <p>{descripcionPieza}</p>
          </div>

          {/* ACORDEÓN DE DETALLES TÉCNICOS Y ENVÍOS */}
          <div className="pd-accordion-container">
            <div className="pd-accordion-item">
              <button className="pd-accordion-header" onClick={() => toggleAccordion('details')}>
                <span>{t('product.detallesTitulo')}</span>
                <span className="pd-accordion-icon">{openAccordion === 'details' ? '−' : '+'}</span>
              </button>
              <div className={`pd-accordion-content ${openAccordion === 'details' ? 'open' : ''}`}>
                <div className="pd-tech-specs">
                  <div className="pd-tech-row">
                    <span className="pd-tech-label">{t('product.medidas')}</span>
                    <span className="pd-tech-val">{medidasExtraidas}</span>
                  </div>
                  {pasoMinimo !== null && (
                    <div className="pd-tech-row">
                      <span className="pd-tech-label">{t('product.pasoMinimo')}</span>
                      <span className="pd-tech-val">{t('product.pasoMinimoValor', { cm: pasoMinimo })}</span>
                    </div>
                  )}
                  <EscalaVisual
                    medidas={mueble.medidas}
                    descripcion={mueble.descripcion}
                    nombre={nombrePieza}
                  />
                  {materialTexto && (
                    <div className="pd-tech-row">
                      <span className="pd-tech-label">{t('product.material')}</span>
                      <span className="pd-tech-val">{materialTexto}</span>
                    </div>
                  )}
                  {epocaTexto && (
                    <div className="pd-tech-row">
                      <span className="pd-tech-label">{t('product.epoca')}</span>
                      <span className="pd-tech-val">{epocaTexto}</span>
                    </div>
                  )}
                  <div className="pd-tech-row">
                    <span className="pd-tech-label">{t('product.disponibilidad')}</span>
                    <span className="pd-tech-val">{disponibilidadTexto}</span>
                  </div>
                </div>
                {/* Sin material, época ni estado fijos: eran iguales para todas las piezas y no eran
                    ciertos para la mayoría. Lo que se sepa de cada pieza va en su descripción. */}
              </div>
            </div>
            
            <div className="pd-accordion-item">
              <button className="pd-accordion-header" onClick={() => toggleAccordion('shipping')}>
                <span>{t('product.enviosTitulo')}</span>
                <span className="pd-accordion-icon">{openAccordion === 'shipping' ? '−' : '+'}</span>
              </button>
              <div className={`pd-accordion-content ${openAccordion === 'shipping' ? 'open' : ''}`}>
                <div className="pd-shipping-zones" aria-label={t('product.zonasEntregaAria')}>
                  <ul className="pd-shipping-list">
                    <li className="pd-shipping-row">
                      <span className="pd-shipping-zone">{t('product.envioRecogida')}</span>
                      <span className="pd-shipping-rate pd-shipping-rate--free">{t('product.envioGratis')}</span>
                    </li>
                    <li className="pd-shipping-row">
                      <span className="pd-shipping-zone">{t('product.envioCiudad')}</span>
                      <span className="pd-shipping-rate">{t('product.envioCiudadTarifa')}</span>
                    </li>
                    <li className="pd-shipping-row">
                      <span className="pd-shipping-zone">{t('product.envioMetropolitana')}</span>
                      <span className="pd-shipping-rate">{t('product.envioMetropolitanaTarifa')}</span>
                    </li>
                    <li className="pd-shipping-row">
                      <span className="pd-shipping-zone">{t('product.envioPeninsula')}</span>
                      <span className="pd-shipping-rate">{t('product.envioPeninsulaTarifa')}</span>
                    </li>
                  </ul>
                  <p className="pd-shipping-note">
                    {t('product.envioNota')}
                  </p>
                </div>
                <p className="pd-shipping-returns">
                  {t('product.enviosDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ALQUILER POR FECHAS A ANCHO COMPLETO (cuando la pieza también se vende) */}
      {conCalendario && !sinCompra && (
        <div id="pd-reservas" className="pd-reserva-fullwidth">
          <Suspense fallback={null}>
            <PanelReserva
              key={mueble.id}
              mueble={mueble}
              disponibilidad={datosDispNormalizados}
              onRecargar={() => setRecargas((n) => n + 1)}
              precioEnCabecera={false}
              anchoCompleto
            />
          </Suspense>
        </div>
      )}

      {/* PIEZAS RELACIONADAS */}
      {relacionados.length > 0 && (
        <section className="pd-related-section" aria-labelledby="pd-related-title">
          <h2 id="pd-related-title" className="pd-related-title font-display">
            {t('product.relacionadosTitulo')}
          </h2>
          <div className="pd-related-grid">
            {relacionados.map((item) => (
              <ProductCard key={item.id} mueble={item} />
            ))}
          </div>
        </section>
      )}

      <VistosRecientemente excluirId={mueble.id} />

      {/* BARRA STICKY INFERIOR AL HACER SCROLL */}
      {stickyVisible && (
        <aside className="pd-sticky-bar" role="complementary" aria-label={t('product.accionesProductoAria')}>
          <div className="pd-sticky-container">
            <div className="pd-sticky-info">
              <img
                src={mainImage || PLACEHOLDER_IMG}
                alt={nombrePieza}
                className="pd-sticky-thumb"
                loading="lazy"
                decoding="async"
              />
              <div className="pd-sticky-text">
                <span className="pd-sticky-nombre font-display">{nombrePieza}</span>
                <div className="pd-sticky-meta">
                  <span>{textoPrecio(mueble, lang)}</span>
                  {mueble.referencia && <span className="pd-sticky-ref">{t('header.refPrefix')} {mueble.referencia}</span>}
                </div>
              </div>
            </div>
            <div className="pd-sticky-actions">
              {mueble.estado === 'vendido' || vendidaEnCalendario ? (
                <button className="pd-sticky-btn" disabled>{t('product.agotado')}</button>
              ) : mueble.estado === 'alquilado' ? (
                <button className="pd-sticky-btn" disabled>{t('product.alquilado')}</button>
              ) : !preguntar && !sinCompra && !noComprable ? (
                <>
                  <button
                    type="button"
                    className="pd-sticky-btn pd-sticky-btn-primary"
                    disabled={cestaLlena}
                    onClick={handleAddToCart}
                  >
                    {cestaLlena ? t('product.cestaLlena') : t('product.anadirCesta')}
                  </button>
                  {conCalendario && (
                    <button type="button" className="pd-sticky-btn" onClick={irAReservas}>
                      {t('product.alquilarSticky')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="pd-sticky-btn"
                    onClick={() => setModalContactoAbierto(true)}
                  >
                    {t('product.solicitarInfo')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="pd-sticky-btn pd-sticky-btn-primary"
                  onClick={() => setModalContactoAbierto(true)}
                >
                  {t('product.solicitarInfo')}
                </button>
              )}
            </div>
          </div>
        </aside>
      )}

      <ImageLightbox
        abierto={lightboxAbierto}
        imagenes={mueble.imagenes?.length ? mueble.imagenes : [mainImage || PLACEHOLDER_IMG]}
        indiceInicial={Math.max(0, (mueble.imagenes || []).indexOf(mainImage))}
        nombre={nombrePieza}
        onCerrar={() => setLightboxAbierto(false)}
      />

      {/* MODAL DE CONTACTO CON REFERENCIA RELLENADA */}
      {modalContactoAbierto && (
        <ModalContacto
          mueble={mueble}
          onClose={() => setModalContactoAbierto(false)}
        />
      )}
    </div>
  );
};

export default ProductDetail;
