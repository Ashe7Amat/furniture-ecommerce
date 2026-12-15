import { useContext, useEffect, useRef, useState } from 'react';
import { ToastContext } from '../../../context/ToastContext';
import { marcarMensajeLeido, crearEnCalendarioAdmin, responderMensaje } from '../../../services/api';
import { reservasActivas } from '../../../utils/reservas';
import Icon from '../Icon';
import AltaCalendarioModal from '../modales/AltaCalendarioModal';
import DialogoReserva from '../modales/DialogoReserva';
import { recortar, fechaMensaje, piezasDelMensaje, buscarPiezas, textoEstado } from '../mensajes';
import { hoyMasReciente } from '../reservasAdmin';
import '../../../styles/AdminReservas.css';

// Pestaña "Mensajes": lo que llega por el formulario de contacto (tabla mensajes_contacto). La lista
// viene del contenedor (useAdminDatos), porque la insignia de no leídos está en la barra lateral.
// Pulsar una fila abre el mensaje entero, desde donde se marca como leído.
// Si el mensaje nombra piezas por su referencia (el botón «Preguntar por esta pieza» de la web escribe
// «(ref. NAV-SIL-001)»), el modal enseña una tarjeta por pieza, con botones para abrir su editor y,
// con las reservas encendidas (VITE_RESERVAS_ACTIVAS), para registrar un alquiler con los datos del cliente.
// También salen las piezas cuyo nombre entero escribe el cliente, marcadas aparte porque son menos
// seguras. Si no sale ninguna, «Buscar pieza relacionada» busca a mano en el inventario ya cargado.

const ORIGEN = { referencia: 'Detectada por referencia', nombre: 'Detectada por nombre' };
// En el buscador manual se enseñan como mucho estas; si hay más, se pide afinar.
const MAX_RESULTADOS = 20;

const Miniatura = ({ mueble }) => {
  const foto = mueble.imagenes?.[0];
  return foto
    ? <img className="mensaje-pieza-foto" src={foto} alt="" width="60" height="60" />
    : <span className="mensaje-pieza-foto sin-foto" aria-hidden="true" />;
};

const TarjetaPieza = ({ referencia, mueble, origen, onEditar, onReservar }) => {
  if (!mueble) {
    return <li className="mensaje-pieza no-encontrada">Pieza no encontrada ({referencia})</li>;
  }
  return (
    <li className="mensaje-pieza">
      <Miniatura mueble={mueble} />
      <div className="mensaje-pieza-datos">
        <strong>{mueble.nombre}</strong>
        {referencia && <span className="mensaje-pieza-ref">{referencia}</span>}
        <span className={`mensaje-pieza-origen ${origen}`}>{ORIGEN[origen]}</span>
        <span className={`status-pill ${mueble.estado || 'disponible'}`}>{textoEstado(mueble.estado)}</span>
      </div>
      <div className="mensaje-pieza-botones">
        <button type="button" className="admin-btn-ghost" onClick={() => onEditar(mueble)}>
          Ver/Editar pieza
        </button>
        {onReservar && (
          <button type="button" className="admin-btn-ghost" onClick={() => onReservar(mueble)}>
            Crear reserva
          </button>
        )}
      </div>
    </li>
  );
};

// El buscador manual: filtra los muebles que ya tiene el panel, sin pedir nada al servidor. Elegir una
// pieza abre su editor. No guarda nada que una el mensaje con la pieza.
const BuscarPiezaModal = ({ muebles, onElegir, onCerrar }) => {
  const [busqueda, setBusqueda] = useState('');
  const campo = useRef(null);
  // El diálogo lleva el foco a su primer botón (cerrar); aquí lo normal es empezar a escribir. Este
  // efecto corre después del de DialogoReserva, que es su hijo.
  useEffect(() => {
    campo.current.focus();
  }, []);
  const encontradas = buscarPiezas(muebles, busqueda);
  const resto = encontradas.length - MAX_RESULTADOS;
  return (
    <DialogoReserva titulo="Buscar pieza relacionada" onCerrar={onCerrar}>
      <p className="reservas-dialogo-texto">
        Esto no guarda la relación en la base de datos: solo ayuda a encontrar la pieza mientras respondes.
      </p>
      <input
        ref={campo}
        type="search"
        className="buscar-pieza-campo"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Nombre o referencia"
        aria-label="Buscar en el inventario"
      />
      {busqueda.trim() && encontradas.length === 0 && <p className="admin-empty-note">Ninguna pieza coincide.</p>}
      {encontradas.length > 0 && (
        <ul className="buscar-pieza-lista" aria-label="Resultados">
          {encontradas.slice(0, MAX_RESULTADOS).map((m) => (
            <li key={m.id}>
              <button type="button" className="buscar-pieza-resultado" onClick={() => onElegir(m)}>
                <Miniatura mueble={m} />
                <span className="mensaje-pieza-datos">
                  <strong>{m.nombre}</strong>
                  {m.referencia && <span className="mensaje-pieza-ref">{m.referencia}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {resto > 0 && (
        <p className="admin-empty-note">
          {resto === 1 ? 'Hay 1 pieza más' : `Hay ${resto} piezas más`}: escribe más para afinar.
        </p>
      )}
      <div className="reservas-dialogo-botones">
        <button type="button" className="admin-btn-ghost" onClick={onCerrar}>Volver al mensaje</button>
      </div>
    </DialogoReserva>
  );
};

// Respuestas enviadas desde el panel (tabla mensajes_respuestas), de la más antigua a la más nueva.
const respuestasDe = (mensaje) => mensaje.respuestas || [];
const estadoMensaje = (mensaje) => {
  if (respuestasDe(mensaje).length > 0) return { texto: 'Respondido', clase: 'respondido', badge: 'success' };
  return mensaje.leido
    ? { texto: 'Leído', clase: 'leido', badge: 'neutral' }
    : { texto: 'Sin leer', clase: 'no-leido', badge: 'warning' };
};
const MAX_RESPUESTA = 5000;

// La caja para contestar: el texto sale por email al cliente desde el remitente de la tienda, con su
// mensaje citado debajo, sin que vea el correo personal de quien contesta. Lo que conteste el cliente
// llega al buzón de la tienda, no al panel.
const ResponderMensaje = ({ mensaje, onEnviada }) => {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  // La guarda de un segundo envío (doble clic) antes de que el botón se desactive.
  const enCurso = useRef(false);
  const vacio = texto.trim() === '';

  const enviar = async (e) => {
    e.preventDefault();
    if (vacio || enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError('');
    const { data, error: fallo } = await responderMensaje(mensaje.id, texto);
    enCurso.current = false;
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setTexto('');
    onEnviada(data);
  };

  return (
    <form className="mensaje-responder" onSubmit={enviar}>
      <label htmlFor="mensaje-respuesta">Responder a {mensaje.email}</label>
      <textarea
        id="mensaje-respuesta"
        rows={5}
        maxLength={MAX_RESPUESTA}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        disabled={enviando}
        aria-describedby="mensaje-respuesta-ayuda"
      />
      <p id="mensaje-respuesta-ayuda" className="mensaje-responder-ayuda">
        Le llega por email desde la dirección de la tienda, con su mensaje citado debajo. Tu correo personal no aparece.
      </p>
      {error && <p className="mensaje-responder-error" role="alert">{error}</p>}
      <button type="submit" className="admin-btn admin-btn-primary" disabled={vacio || enviando}>
        {enviando ? 'Enviando…' : 'Enviar respuesta'}
      </button>
    </form>
  );
};

const MensajeModal = ({ mensaje, piezas, marcando, onMarcarLeido, onEditar, onReservar, onBuscar, onRespondido, onCerrar }) => (
  <div className="admin-modal-overlay">
    <div className="admin-modal-content mensaje-modal admin-modal-card" role="dialog" aria-modal="true" aria-labelledby="mensaje-titulo">
      <div className="admin-modal-header">
        <h3 id="mensaje-titulo">Mensaje de {mensaje.nombre}</h3>
        <button className="admin-modal-close" onClick={onCerrar} aria-label="Cerrar"><Icon name="close" /></button>
      </div>
      <dl className="mensaje-datos">
        <dt>Email</dt>
        <dd><a href={`mailto:${mensaje.email}`}>{mensaje.email}</a></dd>
        <dt>Fecha</dt>
        <dd>{fechaMensaje(mensaje.created_at)}</dd>
        <dt>Estado</dt>
        <dd>{estadoMensaje(mensaje).texto}</dd>
      </dl>
      <p className="mensaje-texto">{mensaje.mensaje}</p>
      {piezas.length > 0 && (
        <section className="mensaje-piezas" aria-label="Piezas del mensaje">
          <h4>{piezas.length === 1 ? 'Pieza del mensaje' : 'Piezas del mensaje'}</h4>
          <ul>
            {piezas.map((p) => (
              <TarjetaPieza key={p.mueble?.id ?? p.referencia} {...p} onEditar={onEditar} onReservar={onReservar} />
            ))}
          </ul>
        </section>
      )}
      {!piezas.some((p) => p.mueble) && (
        <button type="button" className="admin-btn-ghost mensaje-buscar-pieza" onClick={onBuscar}>
          Buscar pieza relacionada
        </button>
      )}
      {respuestasDe(mensaje).length > 0 && (
        <section className="mensaje-respuestas" aria-label="Respuestas enviadas">
          <h4>{respuestasDe(mensaje).length === 1 ? 'Respuesta enviada' : 'Respuestas enviadas'}</h4>
          <ol>
            {respuestasDe(mensaje).map((r) => (
              <li key={r.id}>
                <span className="mensaje-respuesta-meta">{fechaMensaje(r.created_at)} · {r.enviado_por}</span>
                <p className="mensaje-respuesta-texto">{r.texto}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <ResponderMensaje key={mensaje.id} mensaje={mensaje} onEnviada={onRespondido} />
      <div className="mensaje-acciones">
        {!mensaje.leido && (
          <button className="admin-btn admin-btn-primary" onClick={onMarcarLeido} disabled={marcando}>
            {marcando ? 'Guardando…' : 'Marcar como leído'}
          </button>
        )}
        <button className="admin-btn-ghost" onClick={onCerrar}>Volver a la lista</button>
      </div>
    </div>
  </div>
);

// Las tarjetas del mensaje: primero las de referencia, que son las más fiables, y luego las de nombre.
const piezasEnOrden = ({ porReferencia, porNombre }) => [
  ...porReferencia.map((p) => ({ ...p, origen: 'referencia' })),
  ...porNombre.map((p) => ({ ...p, origen: 'nombre' }))
];

const MensajesTab = ({ mensajes, setMensajes, errorMensajes, recargarMensajes, muebles, abrirEditorMueble }) => {
  const { showToast } = useContext(ToastContext);
  const [filtro, setFiltro] = useState('todos');
  const [abierto, setAbierto] = useState(null);
  const [marcando, setMarcando] = useState(false);
  // El alta de alquiler abierta desde un mensaje: { inicial, hoy }, y lo que pasa al guardarla.
  const [alta, setAlta] = useState(null);
  const [guardandoAlta, setGuardandoAlta] = useState(false);
  // La guarda de un segundo envío (Intro dos veces) antes de que el botón se desactive.
  const guardando = useRef(false);
  const [errorAlta, setErrorAlta] = useState('');
  // El buscador manual, abierto encima del mensaje (al volver, el mensaje sigue ahí).
  const [buscando, setBuscando] = useState(false);

  const noLeidos = mensajes.filter((m) => !m.leido).length;
  const FILTROS = {
    todos: () => true,
    'no-leidos': (m) => !m.leido,
    'sin-responder': (m) => respuestasDe(m).length === 0
  };
  const visibles = mensajes.filter(FILTROS[filtro]);

  const marcarLeido = async () => {
    setMarcando(true);
    const actualizado = await marcarMensajeLeido(abierto.id);
    setMarcando(false);
    if (!actualizado) {
      showToast('No se pudo marcar el mensaje como leído', 'error');
      return;
    }
    setMensajes((lista) => lista.map((m) => (m.id === actualizado.id ? { ...m, leido: true } : m)));
    setAbierto((actual) => ({ ...actual, leido: true }));
    showToast('Mensaje marcado como leído', 'success');
  };

  // La respuesta ya ha salido por email: se añade al mensaje (en la lista y en el abierto), que además
  // queda leído, como en el servidor.
  const respondido = (respuesta) => {
    const conRespuesta = (m) =>
      m.id === respuesta.mensaje_id ? { ...m, leido: true, respuestas: [...respuestasDe(m), respuesta] } : m;
    setMensajes((lista) => lista.map(conRespuesta));
    setAbierto(conRespuesta);
    showToast('Respuesta enviada', 'success');
  };

  // El editor de la pieza es el del inventario (vive en Admin.jsx); el mensaje se cierra para que no
  // haya dos diálogos abiertos a la vez.
  // Si se llega desde el buscador, se cierra también (si no, saldría abierto en el siguiente mensaje).
  const editarPieza = (mueble) => {
    setBuscando(false);
    setAbierto(null);
    abrirEditorMueble(mueble);
  };

  const reservarPieza = (mueble) => {
    setErrorAlta('');
    setAlta({ inicial: { mueble_id: mueble.id, nombre: abierto.nombre, email: abierto.email }, hoy: hoyMasReciente(null) });
    setAbierto(null);
  };

  const enviarAlta = async (datos) => {
    if (guardando.current) return;
    guardando.current = true;
    setGuardandoAlta(true);
    const { error } = await crearEnCalendarioAdmin('alquiler', datos);
    guardando.current = false;
    setGuardandoAlta(false);
    if (error) {
      setErrorAlta(error);
      return;
    }
    setAlta(null);
    showToast('Alquiler registrado', 'success');
  };

  return (
    <div className="admin-view fade-in">
      <div className="admin-view-head">
        <h2 className="admin-title-h2">Mensajes</h2>
        <p>{mensajes.length} mensaje{mensajes.length === 1 ? '' : 's'} · {noLeidos} sin leer</p>
      </div>

      {errorMensajes ? (
        <div className="mensajes-error" role="alert">
          <p>No se pudieron cargar los mensajes.</p>
          <button className="admin-btn-ghost" onClick={recargarMensajes}>Reintentar</button>
        </div>
      ) : (
        <>
          <div className="admin-toolbar">
            <select className="admin-select" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar mensajes">
              <option value="todos">Todos</option>
              <option value="no-leidos">No leídos</option>
              <option value="sin-responder">Sin responder</option>
            </select>
          </div>

          {visibles.length === 0 ? (
            <p className="inventory-empty">
              {mensajes.length === 0
                ? 'Todavía no ha llegado ningún mensaje.'
                : filtro === 'sin-responder'
                  ? 'No hay mensajes sin responder.'
                  : 'No hay mensajes sin leer.'}
            </p>
          ) : (
            <div className="admin-table-container">
              <table className="mensajes-tabla admin-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Email</th>
                    <th>Mensaje</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((m) => (
                    <tr key={m.id} className={m.leido ? 'is-leido' : 'is-no-leido'} onClick={() => setAbierto(m)}>
                      <td>
                        <button className="mensajes-abrir" onClick={(e) => { e.stopPropagation(); setAbierto(m); }}>
                          {m.nombre}
                        </button>
                      </td>
                      <td title={m.email}>{recortar(m.email, 28)}</td>
                      <td title={m.mensaje}>{recortar(m.mensaje, 60)}</td>
                      <td>{fechaMensaje(m.created_at)}</td>
                      <td>
                        <span className={`mensaje-estado ${estadoMensaje(m).clase} admin-badge-${estadoMensaje(m).badge}`}>
                          {estadoMensaje(m).texto}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {abierto && (
        <MensajeModal
          mensaje={abierto}
          piezas={piezasEnOrden(piezasDelMensaje(abierto, muebles))}
          marcando={marcando}
          onMarcarLeido={marcarLeido}
          onEditar={editarPieza}
          onReservar={reservasActivas() ? reservarPieza : null}
          onBuscar={() => setBuscando(true)}
          onRespondido={respondido}
          onCerrar={() => setAbierto(null)}
        />
      )}

      {abierto && buscando && (
        <BuscarPiezaModal muebles={muebles} onElegir={editarPieza} onCerrar={() => setBuscando(false)} />
      )}

      {alta && (
        <AltaCalendarioModal
          tipo="alquiler"
          muebles={muebles}
          hoy={alta.hoy}
          inicial={alta.inicial}
          enviando={guardandoAlta}
          error={errorAlta}
          onEnviar={enviarAlta}
          onCerrar={() => setAlta(null)}
        />
      )}
    </div>
  );
};

export default MensajesTab;
