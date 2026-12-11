import { useState, useContext, useEffect, useRef, lazy, Suspense } from 'react';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import { getMuebles, updateProfile, getMisPedidos, reenviarVerificacion } from '../services/api';
import { formatPrice, textoPrecio } from '../utils/format';
import { PLACEHOLDER_IMG } from '../utils/images';
import { Link, useSearchParams } from 'react-router-dom';
import { reservasActivas } from '../utils/reservas';
import { rutaConsultarSeleccion } from '../utils/preguntarPorPieza';
import { abrirDossierImprimible } from '../utils/dossierSeleccion';
import { abrirJustificanteImprimible } from '../utils/justificantePedido';
import { MAX_LONGITUD_NOTA, obtenerNotasFavoritos, guardarNotaFavorito } from '../utils/notasFavoritos';
import { construirUrlSeleccion } from '../utils/seleccionUrl';
import { rutaMueble } from '../utils/slugMueble';
import { BRAND } from '../theme/brand.config';
import PresupuestoRodajeModal from '../components/PresupuestoRodajeModal';
import './Profile.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

// Reservas por fechas (docs/reservas-diseno.md): "Mis Reservas" solo se descarga si se abre su
// pestaña, que solo existe con el interruptor encendido.
const MisReservas = lazy(() => import('../components/reservas/MisReservas'));

const LOCALES_FECHA = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB', fr: 'fr-FR' };

export default function Profile() {
  const { lang, t } = useIdioma();
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: t('profile.seoTitle'), noindex: true });
  const { user, login } = useContext(AuthContext);
  const { showToast } = useContext(ToastContext);
  const { favorites } = useContext(FavoritesContext);
  const [searchParams] = useSearchParams();
  
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'datos');
  const [nombre, setNombre] = useState(user?.nombre || '');
  const [email, setEmail] = useState(user?.email || '');
  const [passwordActual, setPasswordActual] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarNuevaPassword, setConfirmarNuevaPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [favMuebles, setFavMuebles] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [cargandoPedidos, setCargandoPedidos] = useState(false);
  const [pedidosSinVerificar, setPedidosSinVerificar] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [presupuestoAbierto, setPresupuestoAbierto] = useState(false);
  const [notasFav, setNotasFav] = useState(() => obtenerNotasFavoritos());
  const [nombreProyecto, setNombreProyecto] = useState('');
  const [ocultarPrecios, setOcultarPrecios] = useState(false);
  // H18: sin el email confirmado no se ven los pedidos (el servidor responde 403). Una sesión de
  // antes de H18 no trae el campo: cuenta como sin verificar hasta que la renovación lo actualice.
  const emailVerificado = user?.email_verificado === true;
  // Reservas por fechas (docs/reservas-diseno.md): la pestaña "Mis Reservas" solo existe con el
  // interruptor encendido. Se abre también con ?tab=reservas (el enlace de la página de éxito).
  const conReservas = reservasActivas();

  // En el móvil las pestañas van en una fila que se desplaza: con "Mis Reservas" al final, entrar por
  // ?tab=reservas la dejaba fuera de la pantalla. La pestaña activa se lleva al centro de la fila.
  const menuRef = useRef(null);
  useEffect(() => {
    const menu = menuRef.current;
    const activa = menu?.querySelector('button.active');
    if (!activa || menu.scrollWidth <= menu.clientWidth) return;
    const izquierda = activa.getBoundingClientRect().left - menu.getBoundingClientRect().left + menu.scrollLeft;
    menu.scrollLeft = izquierda - (menu.clientWidth - activa.offsetWidth) / 2;
  }, [activeTab, conReservas]);

  useEffect(() => {
    if (activeTab === 'favoritos') {
      getMuebles().then(data => {
        setFavMuebles(data.filter(m => favorites.includes(m.id)));
      });
    }
  }, [activeTab, favorites]);

  useEffect(() => {
    if (activeTab === 'pedidos' && emailVerificado) {
      setCargandoPedidos(true);
      getMisPedidos().then(data => {
        setPedidosSinVerificar(data?.sinVerificar === true);
        setPedidos(Array.isArray(data) ? data : []);
        setCargandoPedidos(false);
      });
    }
  }, [activeTab, emailVerificado]);

  const ETIQUETA_ESTADO = {
    procesando: t('profile.estadoProcesando'),
    enviado: t('profile.estadoEnviado'),
    entregado: t('profile.estadoEntregado'),
    cancelado: t('profile.estadoCancelado'),
  };
  const CLASE_ESTADO = { procesando: 'badge-warning', enviado: 'badge-info', entregado: 'badge-success', cancelado: 'badge-danger' };

  if (!user) {
    return (
      <div className="profile-container-empty">
        <p>{t('profile.sinSesion')}</p>
      </div>
    );
  }

  const pedirCorreo = async (confirmacion) => {
    setReenviando(true);
    const res = await reenviarVerificacion();
    setReenviando(false);
    if (res.error) showToast(res.error, 'error');
    else showToast(confirmacion, 'success');
  };

  const handleCopiarEnlaceSeleccion = async () => {
    const url = construirUrlSeleccion(favMuebles);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast(t('profile.enlaceCopiado'), 'success');
        return;
      }
    } catch {
      // Sin permiso o portapapeles no disponible
    }
    showToast(t('profile.enlaceNoCopiado'), 'warning');
  };

  const handleCambioNota = (muebleId, texto) => {
    setNotasFav(guardarNotaFavorito(muebleId, texto));
  };

  // Sin "te hemos enviado": las cuentas de antes de H18 nunca recibieron el correo.
  const avisoSinVerificar = (
    <div className="aviso-verificacion" role="status">
      <p>
        {t('profile.avisoVerificarPre')} <strong>{user.email}</strong>, {t('profile.avisoVerificarPedidos')}{conReservas && ` ${t('profile.avisoVerificarReservas')}`}.
        {' '}{t('profile.avisoVerificarPost')}
      </p>
      <button type="button" className="aviso-verificacion-btn" onClick={() => pedirCorreo(t('profile.correoEnviado'))} disabled={reenviando}>
        {reenviando ? t('profile.enviandoEnlace') : t('profile.enviarEnlace')}
      </button>
    </div>
  );

  const handleUpdatePerfil = async (e) => {
    e.preventDefault();
    
    const estaCambiandoEmail = email !== user.email;
    const estaCambiandoPassword = nuevaPassword.length > 0;

    if ((estaCambiandoEmail || estaCambiandoPassword) && !passwordActual) {
      showToast(t('profile.errPasswordActual'), 'error');
      return;
    }

    if (nuevaPassword && nuevaPassword !== confirmarNuevaPassword) {
      showToast(t('profile.errPasswordsNoCoinciden'), 'error');
      return;
    }

    setLoading(true);
    try {
      const data = await updateProfile({
        emailActual: user.email,
        nuevoNombre: nombre,
        nuevoEmail: email,
        passwordActual: (estaCambiandoEmail || estaCambiandoPassword) ? passwordActual : undefined,
        nuevaPassword: estaCambiandoPassword ? nuevaPassword : undefined
      });

      if (data.error) {
        showToast(data.error, 'error');
      } else {
        login(data.user, data.token, data.refreshToken);
        setPasswordActual('');
        setNuevaPassword('');
        setConfirmarNuevaPassword('');
        setEmail(data.user.email);
        if (data.user.email_pendiente && estaCambiandoEmail) showToast(data.message, 'success');
        else showToast(t('profile.actualizadoToast'), 'success');
      }
    } catch (error) {
      showToast(t('profile.errorServidorToast'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profile-page-wrapper">
      <div className="profile-header">
        <h1>{t('profile.titulo')}</h1>
        <p className="welcome-text">{t('profile.bienvenidaPre')} <strong>{user.nombre}</strong>. {t('profile.bienvenidaPost')}</p>
      </div>

      {!emailVerificado && avisoSinVerificar}
      {emailVerificado && user.email_pendiente && (
        <div className="aviso-verificacion" role="status">
          <p>
            {t('profile.pendientePre')} <strong>{user.email_pendiente}</strong>. {t('profile.pendientePost', { email: user.email })}
          </p>
          <button type="button" className="aviso-verificacion-btn" onClick={() => pedirCorreo(t('profile.otroCorreoEnviado'))} disabled={reenviando}>
            {reenviando ? t('profile.enviandoEnlace') : t('profile.enviarOtro')}
          </button>
        </div>
      )}

      <div className="profile-layout">
        <aside className="profile-tabs-menu" ref={menuRef}>
          <button 
            className={activeTab === 'datos' ? 'active' : ''} 
            onClick={() => setActiveTab('datos')}
          >
            {t('profile.tabDatos')}
          </button>
          <button 
            className={activeTab === 'favoritos' ? 'active' : ''} 
            onClick={() => setActiveTab('favoritos')}
          >
            {t('profile.tabFavoritos', { count: favorites.length })}
          </button>
          <button 
            className={activeTab === 'pedidos' ? 'active' : ''} 
            onClick={() => setActiveTab('pedidos')}
          >
            {t('profile.tabPedidos')}
          </button>
          {conReservas && (
            <button
              className={activeTab === 'reservas' ? 'active' : ''}
              onClick={() => setActiveTab('reservas')}
            >
              {t('profile.tabReservas')}
            </button>
          )}
        </aside>

        <div className="profile-tab-content">
          {activeTab === 'datos' && (
            <div className="tab-pane-animate">
              <h2>{t('profile.infoPersonal')}</h2>
              <form onSubmit={handleUpdatePerfil} className="profile-form-minimal">
                <div className="form-group-clean">
                  <label htmlFor="perfil-nombre">{t('profile.nombreLabel')}</label>
                  <input 
                    id="perfil-nombre"
                    type="text" 
                    value={nombre} 
                    onChange={(e) => setNombre(e.target.value)} 
                    required
                  />
                </div>
                <div className="form-group-clean">
                  <label htmlFor="perfil-email">{t('profile.emailLabel')}</label>
                  <input 
                    id="perfil-email"
                    type="email" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    required
                  />
                </div>
                
                <div className="form-group-clean form-group-security">
                  <label htmlFor="perfil-password-actual">{t('profile.passwordActualLabel')}</label>
                  <input 
                    id="perfil-password-actual"
                    type="password" 
                    value={passwordActual} 
                    onChange={(e) => setPasswordActual(e.target.value)} 
                    placeholder={t('profile.passwordActualPlaceholder')}
                  />
                </div>

                <div className="form-group-clean">
                  <label htmlFor="perfil-password-nueva">{t('profile.passwordNuevaLabel')}</label>
                  <input 
                    id="perfil-password-nueva"
                    type="password" 
                    value={nuevaPassword} 
                    onChange={(e) => setNuevaPassword(e.target.value)} 
                    placeholder={t('profile.passwordNuevaPlaceholder')}
                  />
                </div>

                <div className="form-group-clean">
                  <label htmlFor="perfil-password-confirmar">{t('profile.passwordConfirmarLabel')}</label>
                  <input 
                    id="perfil-password-confirmar"
                    type="password" 
                    value={confirmarNuevaPassword} 
                    onChange={(e) => setConfirmarNuevaPassword(e.target.value)} 
                    placeholder={t('profile.passwordConfirmarPlaceholder')}
                  />
                </div>

                <button type="submit" className="btn-black-solid" disabled={loading}>
                  {loading ? t('profile.guardando') : t('profile.guardarCambios')}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'favoritos' && (
            <div className="tab-pane-animate">
              <h2>{t('profile.favoritosTitulo')}</h2>
              {favorites.length === 0 ? (
                <div className="empty-tab empty-tab--favoritos">
                  <p className="empty-tab-text">{t('profile.favoritosVacio')}</p>
                  <Link to="/catalogo" className="empty-tab-btn">{t('profile.explorarCatalogo')}</Link>
                </div>
              ) : (
                <>
                  {favMuebles.length > 0 && (
                    <>
                      <div className="favorites-actions-bar">
                        <Link
                          to={rutaConsultarSeleccion(favMuebles)}
                          className="favorites-action-btn favorites-action-btn--primary"
                        >
                          {t('profile.consultarSeleccion')}
                        </Link>
                        <button
                          type="button"
                          className="favorites-action-btn"
                          onClick={() =>
                            abrirDossierImprimible(favMuebles, BRAND, {
                              ocultarPrecios,
                              nombreProyecto,
                              lang,
                              notas: notasFav
                            })
                          }
                        >
                          {t('profile.imprimirPdf')}
                        </button>
                        <button
                          type="button"
                          className="favorites-action-btn"
                          onClick={handleCopiarEnlaceSeleccion}
                        >
                          {t('profile.copiarEnlace')}
                        </button>
                        <button
                          type="button"
                          className="favorites-action-btn"
                          onClick={() => setPresupuestoAbierto(true)}
                        >
                          {t('profile.presupuestoRodaje')}
                        </button>
                      </div>
                      <div className="dossier-options-bar" aria-label={t('profile.dossierOpciones')}>
                        <span className="dossier-options-title">{t('profile.dossierOpciones')}</span>
                        <input
                          type="text"
                          className="dossier-project-input"
                          value={nombreProyecto}
                          onChange={(e) => setNombreProyecto(e.target.value)}
                          placeholder={t('profile.dossierProyecto')}
                          aria-label={t('profile.dossierProyecto')}
                          maxLength={80}
                        />
                        <label className="dossier-hide-prices">
                          <input
                            type="checkbox"
                            checked={ocultarPrecios}
                            onChange={(e) => setOcultarPrecios(e.target.checked)}
                          />
                          <span>{t('profile.dossierOcultarPrecios')}</span>
                        </label>
                      </div>
                    </>
                  )}
                  <div className="favorites-profile-grid">
                    {favMuebles.map(mueble => {
                      const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);
                      return (
                        <div key={mueble.id} className="favorite-mini-item">
                          <Link to={rutaMueble(mueble)} className="favorite-mini-card">
                            <img src={mueble.imagenes?.[0] || PLACEHOLDER_IMG} alt={nombrePieza} loading="lazy" decoding="async" />
                            <div className="fav-mini-info">
                              <h3>{nombrePieza}</h3>
                              <p>{textoPrecio(mueble, lang)}</p>
                            </div>
                          </Link>
                          <input
                            type="text"
                            className="favorite-note-input"
                            maxLength={MAX_LONGITUD_NOTA}
                            value={notasFav[mueble.id] || ''}
                            onChange={(e) => handleCambioNota(mueble.id, e.target.value)}
                            placeholder={t('profile.notaProyectoPlaceholder')}
                            aria-label={t('profile.notaProyectoPara', { nombre: nombrePieza })}
                          />
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'pedidos' && (
            <div className="tab-pane-animate">
              <h2>{t('profile.pedidosTitulo')}</h2>
              {!emailVerificado || pedidosSinVerificar ? (
                <p className="empty-tab-text">{t('profile.confirmaPedidos')}</p>
              ) : cargandoPedidos ? (
                <p className="empty-tab-text">{t('profile.cargandoPedidos')}</p>
              ) : pedidos.length === 0 ? (
                <div className="empty-tab empty-tab--pedidos">
                  <p className="empty-tab-text">
                    {t('profile.pedidosVacio', { email: user.email })}
                  </p>
                  <Link to="/catalogo" className="empty-tab-btn">{t('profile.explorarCatalogo')}</Link>
                </div>
              ) : (
                <div className="orders-mock-list">
                  {pedidos.map(pedido => {
                    const items = Array.isArray(pedido.items) ? pedido.items : [];
                    const fecha = pedido.created_at
                      ? new Date(pedido.created_at).toLocaleDateString(LOCALES_FECHA[lang] || 'es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
                      : '—';
                    const estado = pedido.estado || 'procesando';

                    return (
                      <div key={pedido.id} className="order-mock-item">
                        <div className="order-item-header">
                          <span>{t('profile.pedidoNum')} <strong>#{pedido.id.slice(0, 8).toUpperCase()}</strong></span>
                          <span className={`order-status ${CLASE_ESTADO[estado] || 'badge-warning'}`}>
                            {ETIQUETA_ESTADO[estado] || estado}
                          </span>
                        </div>
                        <p className="order-date">{t('profile.realizadoEl', { fecha })}</p>
                        {items.length > 0 && (
                          <ul className="order-items-list">
                            {items.map((item, idx) => (
                              <li key={idx}>
                                <span>{item.nombre}{item.modalidad === 'alquiler' ? ` ${t('profile.alquilerDia')}` : ''}</span>
                                <span>{item.cantidad || 1} x {formatPrice(item.precio)} €</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="order-item-footer">
                          <button
                            type="button"
                            className="order-receipt-btn"
                            onClick={() => abrirJustificanteImprimible(pedido, BRAND, lang)}
                          >
                            {t('profile.imprimirJustificante')}
                          </button>
                          <p className="order-total">{t('profile.total', { total: formatPrice(pedido.total) })}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {conReservas && activeTab === 'reservas' && (
            <div className="tab-pane-animate">
              <h2>{t('profile.reservasTitulo')}</h2>
              {emailVerificado ? (
                <Suspense fallback={<p className="empty-tab-text">{t('profile.cargandoReservas')}</p>}>
                  <MisReservas />
                </Suspense>
              ) : (
                <p className="empty-tab-text">{t('profile.confirmaReservas')}</p>
              )}
            </div>
          )}
        </div>
      </div>
      {presupuestoAbierto && (
        <PresupuestoRodajeModal
          piezas={favMuebles}
          onClose={() => setPresupuestoAbierto(false)}
        />
      )}
    </div>
  );
}
