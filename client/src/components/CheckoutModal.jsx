// client/src/components/CheckoutModal.jsx
import { useState, useContext, useEffect, useRef, useId } from 'react';
import { CartContext, lineaSinPrecio } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { useIdioma } from '../context/LanguageContext';
import { crearSesionPago } from '../services/api';
import { trackEvent } from '../utils/analytics';
import useDialogoModal from '../utils/useDialogoModal';
import '../styles/CheckoutModal.css';

const CheckoutModal = ({ isOpen, onClose }) => {
  // H53: cada etiqueta va unida a su campo. useId, porque el modal puede convivir con otros formularios.
  const idCampos = useId();
  const { cartItems, cartTotal, validateCart } = useContext(CartContext);
  const { t } = useIdioma();
  // H6/H18: con sesión y el email de la cuenta verificado, la compra usa ese email, sin poder
  // cambiarlo (así la confirmación y el pedido van a una dirección comprobada). Sin sesión, o sin
  // verificar, el campo se rellena a mano como siempre (compra de invitado).
  const auth = useContext(AuthContext);
  const emailCuenta = auth?.user?.email_verificado ? auth.user.email : null;
  const [activeTab, setActiveTab] = useState('card');
  const [paymentStatus, setPaymentStatus] = useState('idle'); // idle, checking, redirecting
  const [payError, setPayError] = useState('');

  // Al abrir el modal, comprobamos que ninguna pieza de la cesta se haya vendido o
  // eliminado mientras tanto, para no llegar a Stripe con un carrito ya inválido.
  useEffect(() => {
    if (isOpen) {
      validateCart();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Estados para datos de cliente y envío
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [provincia, setProvincia] = useState('');
  const [notes, setNotes] = useState('');

  // Estados de validación
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const dialogoRef = useRef(null);
  // H55: foco dentro al abrir, Tab no se sale, Escape cierra y el foco vuelve al botón que lo abrió.
  useDialogoModal(isOpen, dialogoRef, () => handleClose());

  if (!isOpen) return null;

  // --- VALIDACIONES DE CAMPOS ---
  const validateEmail = (val) => {
    if (!val) return t('checkout.errEmailReq');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return t('checkout.errEmailFmt');
    return '';
  };

  const validateFullName = (val) => {
    if (!val) return t('checkout.errNombreReq');
    if (val.trim().length < 3) return t('checkout.errNombreMin');
    return '';
  };

  const validatePhone = (val) => {
    const raw = val.replace(/\s+/g, '').replace(/[^0-9]/g, '');
    if (!raw) return t('checkout.errTelReq');
    if (!/^[6789]\d{8}$/.test(raw)) return t('checkout.errTelFmt');
    return '';
  };

  const validateAddress = (val) => {
    if (!val) return t('checkout.errDirReq');
    return '';
  };

  const validateCity = (val) => {
    if (!val) return t('checkout.errCiudadReq');
    return '';
  };

  const validateZipCode = (val) => {
    if (!val) return t('checkout.errCpReq');
    if (!/^\d{5}$/.test(val)) return t('checkout.errCpFmt');
    return '';
  };

  const validateProvincia = (val) => {
    if (!val) return t('checkout.errProvReq');
    return '';
  };

  // --- MANEJADORES DE ENTRADAS ---
  const handleBlur = (field, val, validator) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    setErrors(prev => ({ ...prev, [field]: validator(val) }));
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setEmail(val);
    if (touched.email) {
      setErrors(prev => ({ ...prev, email: validateEmail(val) }));
    }
  };

  const emailCompra = emailCuenta || email;

  // --- CÁLCULO DE VALIDEZ DE FORMULARIO ---
  const isGeneralFormInvalid =
    validateEmail(emailCompra) !== '' ||
    validateFullName(fullName) !== '' ||
    validatePhone(phone) !== '' ||
    validateAddress(address) !== '' ||
    validateCity(city) !== '' ||
    validateZipCode(zipCode) !== '' ||
    validateProvincia(provincia) !== '';

  // --- PAGO REAL CON STRIPE (redirige a la página segura de Stripe) ---
  const handlePagarConTarjeta = async () => {
    setPayError('');
    setPaymentStatus('checking');

    // Última comprobación por si alguna pieza se vendió o se eliminó mientras el
    // cliente rellenaba el formulario. Si hemos tenido que quitar algo, no seguimos:
    // le dejamos ver la cesta actualizada y pulsar Pagar otra vez.
    const cestaValida = await validateCart();
    if (!cestaValida) {
      setPayError(t('checkout.errCestaInvalida'));
      setPaymentStatus('idle');
      return;
    }

    if (cartItems.length === 0) {
      setPayError(t('checkout.errCestaVacia'));
      setPaymentStatus('idle');
      return;
    }

    // C4: con alguna pieza sin precio (precios ocultos) no se paga. La cesta ya desactiva su botón,
    // y el servidor también lo rechaza (403); esto es por si se llega aquí de todos modos.
    if (cartItems.some(lineaSinPrecio)) {
      setPayError(t('cart.sinPrecioEnCesta'));
      setPaymentStatus('idle');
      return;
    }

    setPaymentStatus('redirecting');
    trackEvent('begin_checkout', { value: cartTotal, items_count: cartItems.length });

    const itemsToSend = cartItems.map(item => ({
      productId: item.productId,
      modalidad: item.modalidad,
      cantidad: item.cantidad || 1
    }));

    const res = await crearSesionPago({
      items: itemsToSend,
      clienteInfo: {
        nombre: fullName,
        email: emailCompra,
        telefono: phone,
        direccion: `${address}, ${zipCode} ${city} (${provincia})`,
        notas: notes || 'Ninguna'
      }
    });

    if (res && res.url) {
      window.location.href = res.url; // el comprador termina el pago en Stripe y vuelve a /checkout/exito
      return;
    }

    // El servidor hace su propia validación al crear la sesión (por si la pieza cambió
    // justo en este instante); si rechaza algo, quitamos la cesta de la vista de "todo
    // ok" y mostramos el motivo real que ha dado, en vez de dejar el botón sin reacción.
    setPayError(res?.error || t('checkout.errIniciarPago'));
    setPaymentStatus('idle');
    validateCart();
  };

  const handleClose = () => {
    onClose();
    setTimeout(() => {
      setPaymentStatus('idle');
      setPayError('');
    }, 300);
  };

  return (
    <div className="checkout-overlay">
      {paymentStatus === 'checking' && (
        <div className="processing-overlay">
          <div className="classic-spinner"></div>
          <p>{t('checkout.comprobando')}</p>
        </div>
      )}

      {paymentStatus === 'redirecting' && (
        <div className="processing-overlay">
          <div className="classic-spinner"></div>
          <p>{t('checkout.redirigiendo')}</p>
        </div>
      )}

      {/* H55: se anuncia como diálogo modal, con "Finalizar Pago" como nombre. */}
      <div
        className="checkout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-titulo"
        tabIndex={-1}
        ref={dialogoRef}
      >
        <div className="checkout-header">
          <h2 id="checkout-titulo">{t('checkout.titulo')}</h2>
          <button className="close-checkout" onClick={handleClose} aria-label={t('checkout.cerrar')}>✕</button>
        </div>

        <div className="checkout-body">
          {/* SECCIÓN 1: DATOS DE ENVÍO Y CONTACTO */}
          <div className="checkout-section">
            <h3 className="checkout-section-title">
              {t('checkout.seccion1')}
            </h3>

            <div className="form-row">
              <div className="form-group half">
                <label htmlFor={`${idCampos}-nombre`}>{t('checkout.nombreLabel')}</label>
                <input
                  id={`${idCampos}-nombre`}
                  type="text"
                  placeholder={t('checkout.nombrePlaceholder')}
                  maxLength="100"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => handleBlur('fullName', fullName, validateFullName)}
                />
                {touched.fullName && errors.fullName && <span className="error-text">{errors.fullName}</span>}
              </div>
              <div className="form-group half">
                <label htmlFor={`${idCampos}-telefono`}>{t('checkout.telefonoLabel')}</label>
                <input
                  id={`${idCampos}-telefono`}
                  type="tel"
                  placeholder={t('checkout.telefonoPlaceholder')}
                  maxLength="9"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                  onBlur={() => handleBlur('phone', phone, validatePhone)}
                />
                {touched.phone && errors.phone && <span className="error-text">{errors.phone}</span>}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor={`${idCampos}-email`}>{t('checkout.emailLabel')}</label>
              <input
                id={`${idCampos}-email`}
                type="email"
                placeholder={t('checkout.emailPlaceholder')}
                maxLength="254"
                value={emailCompra}
                onChange={handleEmailChange}
                onBlur={() => handleBlur('email', emailCompra, validateEmail)}
                readOnly={!!emailCuenta}
                aria-describedby={emailCuenta ? 'checkout-email-cuenta' : undefined}
              />
              {emailCuenta && (
                <span id="checkout-email-cuenta" className="checkout-email-cuenta">
                  {t('checkout.emailCuentaNota')}
                </span>
              )}
              {touched.email && errors.email && <span className="error-text">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor={`${idCampos}-direccion`}>{t('checkout.direccionLabel')}</label>
              <input
                id={`${idCampos}-direccion`}
                type="text"
                placeholder={t('checkout.direccionPlaceholder')}
                maxLength="200"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onBlur={() => handleBlur('address', address, validateAddress)}
              />
              {touched.address && errors.address && <span className="error-text">{errors.address}</span>}
            </div>

            <div className="form-row">
              <div className="form-group third">
                <label htmlFor={`${idCampos}-ciudad`}>{t('checkout.ciudadLabel')}</label>
                <input
                  id={`${idCampos}-ciudad`}
                  type="text"
                  placeholder={t('checkout.ciudadPlaceholder')}
                  maxLength="80"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  onBlur={() => handleBlur('city', city, validateCity)}
                />
                {touched.city && errors.city && <span className="error-text">{errors.city}</span>}
              </div>
              <div className="form-group third">
                <label htmlFor={`${idCampos}-cp`}>{t('checkout.cpLabel')}</label>
                <input
                  id={`${idCampos}-cp`}
                  type="text"
                  placeholder={t('checkout.cpPlaceholder')}
                  maxLength="5"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value.replace(/[^0-9]/g, ''))}
                  onBlur={() => handleBlur('zipCode', zipCode, validateZipCode)}
                />
                {touched.zipCode && errors.zipCode && <span className="error-text">{errors.zipCode}</span>}
              </div>
              <div className="form-group third">
                <label htmlFor={`${idCampos}-provincia`}>{t('checkout.provinciaLabel')}</label>
                <input
                  id={`${idCampos}-provincia`}
                  type="text"
                  placeholder={t('checkout.provinciaPlaceholder')}
                  maxLength="60"
                  value={provincia}
                  onChange={(e) => setProvincia(e.target.value)}
                  onBlur={() => handleBlur('provincia', provincia, validateProvincia)}
                />
                {touched.provincia && errors.provincia && <span className="error-text">{errors.provincia}</span>}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor={`${idCampos}-notas`}>{t('checkout.notasLabel')}</label>
              <textarea
                id={`${idCampos}-notas`}
                placeholder={t('checkout.notasPlaceholder')}
                maxLength="200"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows="2"
              />
            </div>
          </div>

          {/* SECCIÓN 2: DETALLES DEL PAGO */}
          <div className="checkout-section checkout-section-payment">
            <h3 className="checkout-section-title checkout-section-title-plain">
              {t('checkout.seccion2')}
            </h3>

            <div className="checkout-tabs">
              <button type="button" className={`tab-btn ${activeTab === 'card' ? 'active' : ''}`} onClick={() => setActiveTab('card')}>{t('checkout.tarjeta')}</button>
              <button type="button" className={`tab-btn ${activeTab === 'apple' ? 'active' : ''}`} onClick={() => setActiveTab('apple')}>{t('checkout.applePay')}</button>
              <button type="button" className={`tab-btn ${activeTab === 'bizum' ? 'active' : ''}`} onClick={() => setActiveTab('bizum')}>{t('checkout.bizum')}</button>
            </div>

            <div className="tab-content-wrapper" style={{ marginTop: '15px' }}>
              {activeTab === 'apple' && (
                <div className="tab-content apple-tab">
                  <p>{t('checkout.applePayNota')}</p>
                </div>
              )}

              {activeTab === 'card' && (
                <div className="tab-content card-tab">
                  <p className="card-tab-note">
                    {t('checkout.stripeNota')}
                  </p>

                  {payError && <p className="payment-error-box">{payError}</p>}

                  <button
                    type="button"
                    className="checkout-btn-solid"
                    onClick={handlePagarConTarjeta}
                    disabled={isGeneralFormInvalid || cartItems.length === 0 || paymentStatus === 'checking' || paymentStatus === 'redirecting'}
                  >
                    {cartItems.length === 0
                      ? t('checkout.cestaVaciaBtn')
                      : t('checkout.pagarBtn', { total: cartTotal.toFixed(2) })}
                  </button>
                </div>
              )}

              {activeTab === 'bizum' && (
                <div className="tab-content bizum-tab">
                  <p>{t('checkout.bizumNota')}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutModal;
