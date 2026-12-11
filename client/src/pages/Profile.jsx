import { useState, useContext, useEffect, useRef, lazy, Suspense } from 'react';
import { AuthContext } from '../context/AuthContext';
import { ToastContext } from '../context/ToastContext';
import { FavoritesContext } from '../context/FavoritesContext';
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
import { BRAND } from '../theme/brand.config';
import PresupuestoRodajeModal from '../components/PresupuestoRodajeModal';
import './Profile.css';
import { useDocumentMeta } from '../utils/useDocumentMeta';

// Reservas por fechas (docs/reservas-diseno.md): "Mis Reservas" solo se descarga si se abre su
// pestaña, que solo existe con el interruptor encendido.
const MisReservas = lazy(() => import('../components/reservas/MisReservas'));

export default function Profile() {
  // Página privada o de paso: fuera de los buscadores (SEO del catálogo, 28 oct 2026).
  useDocumentMeta({ title: 'Mi cuenta', noindex: true });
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

  const ETIQUETA_ESTADO = { procesando: 'Procesando', enviado: 'Enviado', entregado: 'Entregado', cancelado: 'Cancelado' };
  const CLASE_ESTADO = { procesando: 'badge-warning', enviado: 'badge-info', entregado: 'badge-success', cancelado: 'badge-danger' };

  if (!user) {
    return (
      <div className="profile-container-empty">
        <p>Debes iniciar sesión para ver tu perfil.</p>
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
        showToast('Enlace de selección copiado al portapapeles', 'success');
        return;
      }
    } catch {
      // Sin permiso o portapapeles no disponible
    }
    showToast('No se pudo copiar el enlace', 'warning');
  };

  const handleCambioNota = (muebleId, texto) => {
    setNotasFav(guardarNotaFavorito(muebleId, texto));
  };

  // Sin "te hemos enviado": las cuentas de antes de H18 nunca recibieron el correo.
  const avisoSinVerificar = (
    <div className="aviso-verificacion" role="status">
      <p>
        Confirma tu email, <strong>{user.email}</strong>, para ver tus pedidos{conReservas && ' y tus reservas'}.
        Si no tienes el correo con el enlace, te mandamos uno nuevo.
      </p>
      <button type="button" className="aviso-verificacion-btn" onClick={() => pedirCorreo('Te hemos enviado el correo.')} disabled={reenviando}>
        {reenviando ? 'Enviando...' : 'Enviar enlace'}
      </button>
    </div>
  );

  const handleUpdatePerfil = async (e) => {
    e.preventDefault();
    
    const estaCambiandoEmail = email !== user.email;
    const estaCambiandoPassword = nuevaPassword.length > 0;

    if ((estaCambiandoEmail || estaCambiandoPassword) && !passwordActual) {
      showToast('Debes ingresar tu contraseña actual para autorizar cambios en tu correo o contraseña.', 'error');
      return;
    }

    if (nuevaPassword && nuevaPassword !== confirmarNuevaPassword) {
      showToast('Las nuevas contraseñas no coinciden.', 'error');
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
        // Importante: hay que pasar también el access token nuevo que devuelve el servidor
        // (lleva dentro el nombre y el email). Sin él, las peticiones autenticadas
        // posteriores (Mis Pedidos, futuras ediciones del perfil...) irían sin sesión.
        // `data.refreshToken` solo viene si ha cambiado el email o la contraseña: esas
        // sesiones se han cerrado todas (H21) y esta recibe una nueva. Si no viene
        // (undefined), login() conserva el refresh token que había.
        login(data.user, data.token, data.refreshToken);
        setPasswordActual('');
        setNuevaPassword('');
        setConfirmarNuevaPassword('');
        // H18: un email nuevo no se aplica hasta confirmarlo desde él. El campo vuelve al email de
        // la cuenta, y el aviso de arriba dice a dónde se ha mandado el enlace.
        setEmail(data.user.email);
        if (data.user.email_pendiente && estaCambiandoEmail) showToast(data.message, 'success');
        else showToast('¡Perfil actualizado con éxito!', 'success');
      }
    } catch (error) {
      showToast('Error de conexión con el servidor', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profile-page-wrapper">
      <div className="profile-header">
        <h1>Mi Cuenta</h1>
        <p className="welcome-text">Hola, <strong>{user.nombre}</strong>. Gestiona tus datos y revisa tus selecciones desde aquí.</p>
      </div>

      {!emailVerificado && avisoSinVerificar}
      {emailVerificado && user.email_pendiente && (
        <div className="aviso-verificacion" role="status">
          <p>
            Te hemos enviado un enlace a <strong>{user.email_pendiente}</strong>. Hasta que lo confirmes,
            tu cuenta sigue con {user.email}.
          </p>
          <button type="button" className="aviso-verificacion-btn" onClick={() => pedirCorreo('Te hemos enviado otro correo.')} disabled={reenviando}>
            {reenviando ? 'Enviando...' : 'Enviar otro'}
          </button>
        </div>
      )}

      <div className="profile-layout">
        <aside className="profile-tabs-menu" ref={menuRef}>
          <button 
            className={activeTab === 'datos' ? 'active' : ''} 
            onClick={() => setActiveTab('datos')}
          >
            Mis Datos
          </button>
          <button 
            className={activeTab === 'favoritos' ? 'active' : ''} 
            onClick={() => setActiveTab('favoritos')}
          >
            Mis Favoritos ({favorites.length})
          </button>
          <button 
            className={activeTab === 'pedidos' ? 'active' : ''} 
            onClick={() => setActiveTab('pedidos')}
          >
            Historial de Pedidos
          </button>
          {conReservas && (
            <button
              className={activeTab === 'reservas' ? 'active' : ''}
              onClick={() => setActiveTab('reservas')}
            >
              Mis Reservas
            </button>
          )}
        </aside>

        {/* Un div, no un segundo <main>: el contenido de la página ya va dentro del <main id="contenido"> de
            App (H47). */}
        <div className="profile-tab-content">
          {activeTab === 'datos' && (
            <div className="tab-pane-animate">
              <h2>Información Personal</h2>
              <form onSubmit={handleUpdatePerfil} className="profile-form-minimal">
                <div className="form-group-clean">
                  <label htmlFor="perfil-nombre">Nombre completo</label>
                  <input 
                    id="perfil-nombre"
                    type="text" 
                    value={nombre} 
                    onChange={(e) => setNombre(e.target.value)} 
                    required
                  />
                </div>
                <div className="form-group-clean">
                  <label htmlFor="perfil-email">Correo electrónico</label>
                  <input 
                    id="perfil-email"
                    type="email" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    required
                  />
                </div>
                
                <div className="form-group-clean form-group-security">
                  <label htmlFor="perfil-password-actual">Contraseña actual (Solo requerida si cambias correo o contraseña)</label>
                  <input 
                    id="perfil-password-actual"
                    type="password" 
                    value={passwordActual} 
                    onChange={(e) => setPasswordActual(e.target.value)} 
                    placeholder="Introduce tu contraseña para autorizar"
                  />
                </div>

                <div className="form-group-clean">
                  <label htmlFor="perfil-password-nueva">Nueva contraseña (Dejar en blanco si no deseas cambiarla)</label>
                  <input 
                    id="perfil-password-nueva"
                    type="password" 
                    value={nuevaPassword} 
                    onChange={(e) => setNuevaPassword(e.target.value)} 
                    placeholder="Mínimo 6 caracteres"
                  />
                </div>

                <div className="form-group-clean">
                  <label htmlFor="perfil-password-confirmar">Confirmar nueva contraseña</label>
                  <input 
                    id="perfil-password-confirmar"
                    type="password" 
                    value={confirmarNuevaPassword} 
                    onChange={(e) => setConfirmarNuevaPassword(e.target.value)} 
                    placeholder="Repite la nueva contraseña"
                  />
                </div>

                <button type="submit" className="btn-black-solid" disabled={loading}>
                  {loading ? 'Guardando...' : 'GUARDAR CAMBIOS'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'favoritos' && (
            <div className="tab-pane-animate">
              <h2>Tus Piezas Favoritas</h2>
              {favorites.length === 0 ? (
                <div className="empty-tab empty-tab--favoritos">
                  <p className="empty-tab-text">Aún no has guardado ningún mueble en tus favoritos.</p>
                  <Link to="/catalogo" className="empty-tab-btn">Explorar catálogo</Link>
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
                          Consultar por mi selección
                        </Link>
                        <button
                          type="button"
                          className="favorites-action-btn"
                          onClick={() =>
                            abrirDossierImprimible(favMuebles, BRAND, {
                              ocultarPrecios,
                              nombreProyecto,
                              notas: notasFav
                            })
                          }
                        >
                          Imprimir / Guardar PDF
                        </button>
                        <button
                          type="button"
                          className="favorites-action-btn"
                          onClick={handleCopiarEnlaceSeleccion}
                        >
                          Copiar enlace de selección
                        </button>
                        <button
                          type="button"
                          className="favorites-action-btn"
                          onClick={() => setPresupuestoAbierto(true)}
                        >
                          Presupuesto de rodaje
                        </button>
                      </div>
                      <div className="dossier-options-bar" aria-label="Opciones de dossier">
                        <span className="dossier-options-title">Opciones de dossier</span>
                        <input
                          type="text"
                          className="dossier-project-input"
                          value={nombreProyecto}
                          onChange={(e) => setNombreProyecto(e.target.value)}
                          placeholder="Nombre del proyecto / estudio"
                          aria-label="Nombre del proyecto / estudio"
                          maxLength={80}
                        />
                        <label className="dossier-hide-prices">
                          <input
                            type="checkbox"
                            checked={ocultarPrecios}
                            onChange={(e) => setOcultarPrecios(e.target.checked)}
                          />
                          <span>Ocultar precios</span>
                        </label>
                      </div>
                    </>
                  )}
                  <div className="favorites-profile-grid">
                    {favMuebles.map(mueble => (
                      <div key={mueble.id} className="favorite-mini-item">
                        <Link to={`/mueble/${mueble.id}`} className="favorite-mini-card">
                          <img src={mueble.imagenes?.[0] || PLACEHOLDER_IMG} alt={mueble.nombre} loading="lazy" decoding="async" />
                          <div className="fav-mini-info">
                            <h3>{mueble.nombre}</h3>
                            <p>{textoPrecio(mueble)}</p>
                          </div>
                        </Link>
                        <input
                          type="text"
                          className="favorite-note-input"
                          maxLength={MAX_LONGITUD_NOTA}
                          value={notasFav[mueble.id] || ''}
                          onChange={(e) => handleCambioNota(mueble.id, e.target.value)}
                          placeholder="Nota de proyecto (ej. Salón escena 2)"
                          aria-label={`Nota de proyecto para ${mueble.nombre}`}
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'pedidos' && (
            <div className="tab-pane-animate">
              <h2>Historial de Compras</h2>
              {!emailVerificado || pedidosSinVerificar ? (
                <p className="empty-tab-text">Confirma tu email para ver tus pedidos.</p>
              ) : cargandoPedidos ? (
                <p className="empty-tab-text">Cargando tus pedidos...</p>
              ) : pedidos.length === 0 ? (
                <div className="empty-tab empty-tab--pedidos">
                  <p className="empty-tab-text">
                    Todavía no has hecho ninguna compra. Cuando compres algo con este correo ({user.email}), aparecerá aquí.
                  </p>
                  <Link to="/catalogo" className="empty-tab-btn">Explorar catálogo</Link>
                </div>
              ) : (
                <div className="orders-mock-list">
                  {pedidos.map(pedido => {
                    const items = Array.isArray(pedido.items) ? pedido.items : [];
                    const fecha = pedido.created_at
                      ? new Date(pedido.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
                      : '—';
                    const estado = pedido.estado || 'procesando';

                    return (
                      <div key={pedido.id} className="order-mock-item">
                        <div className="order-item-header">
                          <span>Pedido <strong>#{pedido.id.slice(0, 8).toUpperCase()}</strong></span>
                          <span className={`order-status ${CLASE_ESTADO[estado] || 'badge-warning'}`}>
                            {ETIQUETA_ESTADO[estado] || estado}
                          </span>
                        </div>
                        <p className="order-date">Realizado el: {fecha}</p>
                        {items.length > 0 && (
                          <ul className="order-items-list">
                            {items.map((item, idx) => (
                              <li key={idx}>
                                <span>{item.nombre}{item.modalidad === 'alquiler' ? ' (alquiler/día)' : ''}</span>
                                <span>{item.cantidad || 1} x {formatPrice(item.precio)} €</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="order-item-footer">
                          <button
                            type="button"
                            className="order-receipt-btn"
                            onClick={() => abrirJustificanteImprimible(pedido)}
                          >
                            Imprimir justificante
                          </button>
                          <p className="order-total">Total: {formatPrice(pedido.total)} €</p>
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
              <h2>Tus Reservas</h2>
              {emailVerificado ? (
                <Suspense fallback={<p className="empty-tab-text">Cargando tus reservas...</p>}>
                  <MisReservas />
                </Suspense>
              ) : (
                <p className="empty-tab-text">Confirma tu email para ver tus reservas.</p>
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