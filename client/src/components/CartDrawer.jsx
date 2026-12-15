// client/src/components/CartDrawer.jsx
import { useContext, useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CartContext, lineaSinPrecio } from '../context/CartContext';
import { textoSinPrecio } from '../utils/format';
import { traducirCampoMueble, traducirCategoria } from '../i18n/traducciones';
import { urlWhatsappCesta } from '../utils/compartir';
import { comprasActivas } from '../utils/compras';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';
import { useIdioma } from '../context/LanguageContext';
// Carga diferida (auditoría de rendimiento, 5 oct 2026): el pago y el inicio de sesión solo se usan
// desde la cesta, y venían en el paquete inicial de todas las páginas (unos 10 KB de JS más su CSS).
const cargarCheckout = () => import('./CheckoutModal');
const cargarAuth = () => import('./AuthModal');
const CheckoutModal = lazy(cargarCheckout);
const AuthModal = lazy(cargarAuth);
import '../styles/CartDrawer.css';

const CATEGORIAS_SUGERIDAS = ['Mobiliario', 'Iluminación', 'Decoración y hogar', 'Coleccionismo'];

const CartDrawer = () => {
  const { isCartOpen, toggleCart, cartItems, removeFromCart, updateQuantity, cartTotal, validateCart, hayLineasSinPrecio } = useContext(CartContext);
  const { showToast } = useContext(ToastContext);
  const { user } = useContext(AuthContext);
  const { lang, t } = useIdioma();
  const navigate = useNavigate();

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  // Los dos modales se montan la primera vez que hacen falta y se quedan montados (sus animaciones
  // de cierre y su limpieza necesitan seguir montados después de cerrarse).
  const [modalesUsados, setModalesUsados] = useState(false);
  if ((isCheckoutOpen || isAuthOpen) && !modalesUsados) setModalesUsados(true);
  const botonCerrarRef = useRef(null);

  // Al abrir la cesta, comprobamos que las piezas guardadas sigan disponibles (pueden
  // haberse vendido o eliminado desde que se añadieron, sobre todo en cestas antiguas).
  useEffect(() => {
    if (isCartOpen) {
      validateCart();
      // Con la cesta abierta, el pago está a un clic: se descargan ya, para que no haya espera.
      cargarCheckout();
      cargarAuth();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCartOpen]);

  // Accesibilidad: al abrir, el foco va a "Cerrar cesta" y Escape la cierra; al cerrar, el foco
  // vuelve a donde estaba (normalmente, el botón de la cesta de la cabecera). Cerrada, la cesta está
  // oculta también para el teclado y los lectores de pantalla (aria-hidden y visibility en el CSS).
  useEffect(() => {
    if (!isCartOpen) return undefined;
    const focoAnterior = document.activeElement;
    botonCerrarRef.current?.focus();
    const alPulsarTecla = (event) => {
      if (event.key === 'Escape') toggleCart();
    };
    document.addEventListener('keydown', alPulsarTecla);
    return () => {
      document.removeEventListener('keydown', alPulsarTecla);
      if (focoAnterior instanceof HTMLElement) focoAnterior.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCartOpen]);

  const handleCheckoutClick = () => {
    if (!user) {
      setIsAuthOpen(true);
    } else {
      setIsCheckoutOpen(true);
    }
  };

  const handleRemove = (id) => {
    removeFromCart(id);
    showToast(t('cart.eliminadoToast'), 'success');
  };

  return (
    <>
      {/* Overlay translúcido de fondo */}
      <div className={`cart-overlay ${isCartOpen ? 'active' : ''}`} onClick={toggleCart}></div>
      
      {/* Contenedor lateral deslizable (Cart Drawer) */}
      <div
        className={`cart-drawer ${isCartOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cesta-titulo"
        aria-hidden={!isCartOpen}
      >
        <div className="cart-header">
          <h2 id="cesta-titulo">{t('cart.titulo', { count: cartItems.length })}</h2>
          <button className="cart-close-btn" onClick={toggleCart} aria-label={t('cart.cerrar')} ref={botonCerrarRef}>✕</button>
        </div>
        
        <div className="cart-items-container">
          {cartItems.length === 0 ? (
            /* Estado vacío (Empty State) premium y evocador */
            <div className="cart-empty-state">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="cart-empty-icon" aria-hidden="true">
                <path d="M4 18v3h2v-3" />
                <path d="M18 18v3h2v-3" />
                <path d="M5 4h14a1 1 0 0 1 1 1v7H4V5a1 1 0 0 1 1-1z" />
                <path d="M4 12h16" />
                <path d="M5 12v6h14v-6" />
              </svg>
              <h3>{t('cart.vaciaTitulo')}</h3>
              <p>{t('cart.vaciaDesc')}</p>
              <button 
                className="cart-explore-btn" 
                onClick={() => {
                  toggleCart();
                  navigate('/catalogo');
                }}
              >
                {t('cart.explorarColeccion')}
              </button>
              <div className="cart-empty-suggestions">
                <span className="cart-empty-suggestions-label">{t('cart.categoriasSugeridas')}</span>
                <div className="cart-empty-categories">
                  {CATEGORIAS_SUGERIDAS.map((cat) => (
                    <Link
                      key={cat}
                      to={`/catalogo?categoria=${encodeURIComponent(cat)}`}
                      className="cart-empty-cat-link"
                      onClick={toggleCart}
                    >
                      {traducirCategoria(cat, lang)}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Grid con tarjetas de producto refinadas */
            cartItems.map(item => (
              <div key={item.id} className="cart-item">
                <div className="cart-item-img-container">
                  <img src={item.imagen} alt={item.nombre} loading="lazy" decoding="async" />
                </div>
                
                <div className="cart-item-details">
                  <div className="cart-item-meta">
                    <span className="cart-item-modality-badge">
                      {item.modalidad === 'compra' ? t('cart.compra') : t('cart.alquiler')}
                    </span>
                    <button 
                      className="cart-item-delete-btn" 
                      onClick={() => handleRemove(item.id)} 
                      title={t('cart.eliminarArticulo')}
                    >
                      ✕
                    </button>
                  </div>
                  
                  <h3 className="cart-item-title">{traducirCampoMueble(item, 'nombre', lang)}</h3>
                  {item.referencia && (
                    <span className="cart-item-ref">{t('header.refPrefix')} {item.referencia}</span>
                  )}
                  
                  <div className="cart-item-pricing-qty">
                    <span className="cart-item-price-label">{lineaSinPrecio(item) ? textoSinPrecio(lang) : `${item.precio} €`}</span>
                    <div className="cart-qty-selector">
                      <button
                        className="qty-btn"
                        onClick={() => updateQuantity(item.id, -1)}
                        disabled={(item.cantidad || 1) <= 1}
                      >
                        −
                      </button>
                      <span className="qty-number">{item.cantidad || 1}</span>
                      <button
                        className="qty-btn"
                        onClick={() => updateQuantity(item.id, 1)}
                        disabled={(item.cantidad || 1) >= (Number(item.stock) > 0 ? Number(item.stock) : 1)}
                        title={
                          (Number(item.stock) > 0 ? Number(item.stock) : 1) <= 1
                            ? t('cart.soloUnaUnidad')
                            : t('cart.maximoUnidades', { count: item.stock })
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer del Carrito (Subtotal, Promociones en Stripe y Pago Seguro) */}
        {cartItems.length > 0 && (
          <div className="cart-footer">
            <p className="cart-promo-note">
              {t('cart.promoNota')}
            </p>

            <div className="cart-subtotal-row">
              <span>{t('cart.subtotal')}</span>
              <div>
                <span>{cartTotal.toFixed(2)} €</span>
              </div>
            </div>
            
            {/* C4: con alguna pieza sin precio (precios ocultos) no se puede pagar */}
            {/* Compra online apagada (VITE_COMPRAS_ACTIVAS): una cesta guardada de antes no llega al pago */}
            {!comprasActivas() ? (
              <p className="cart-sin-precio-msg">{t('cart.compraOnlineCerrada')}</p>
            ) : (
              hayLineasSinPrecio && <p className="cart-sin-precio-msg">{t('cart.sinPrecioEnCesta')}</p>
            )}
            <button className="cart-checkout-btn" onClick={handleCheckoutClick} disabled={hayLineasSinPrecio || !comprasActivas()}>
              {t('cart.confirmarPedido')}
            </button>
            <a
              href={urlWhatsappCesta(cartItems, { lang, cartTotal, hayLineasSinPrecio })}
              target="_blank"
              rel="noopener noreferrer"
              className="cart-whatsapp-btn"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              {t('cart.consultarWhatsapp')}
            </a>
          </div>
        )}
      </div>

      {modalesUsados && (
        <Suspense fallback={null}>
          {/* Pasarela de pago */}
          <CheckoutModal 
            isOpen={isCheckoutOpen} 
            onClose={() => setIsCheckoutOpen(false)} 
          />

          {/* Pop-up de autenticación suave previa al checkout */}
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onSuccess={() => {
              setIsAuthOpen(false);
              setIsCheckoutOpen(true);
            }}
          />
        </Suspense>
      )}
    </>
  );
};

export default CartDrawer;
