// Paso de confirmación de una reserva (docs/reservas-diseno.md, 6.2 y 6.3): el resumen y el desglose,
// los datos de contacto, la aceptación de las condiciones y el paso al pago. Crea la reserva
// provisional con POST /api/reservas/sesion-pago y lleva a la página de pago de Stripe. Con el mismo
// comportamiento de teclado que los demás modales (utils/useDialogoModal.js).
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useIdioma } from '../../context/LanguageContext';
import { traducirCampoMueble } from '../../i18n/traducciones';
import { crearSesionPagoReserva } from '../../services/api';
import { eurosDeCentimos, fechaLarga } from '../../utils/reservas';
import useDialogoModal from '../../utils/useDialogoModal';
import DesgloseReserva from './DesgloseReserva';
import PedirEnlaceVerificacion from './PedirEnlaceVerificacion';
import { confirmaEmailParaReservar, modoTrayecto, sesionCaducada } from './textosReserva';

// Los mismos límites que el servidor.
const MAX = { nombre: 100, telefono: 30, direccion: 500, notas: 500 };
const ORDEN_CAMPOS = ['nombre', 'telefono', 'direccion', 'acepta'];

const ReservaModal = ({ mueble, seleccion, presupuesto, user, onClose, onConflicto, onPedirSesion }) => {
  const id = useId();
  const { lang, t } = useIdioma();
  const [nombre, setNombre] = useState(() => user?.nombre || '');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [notas, setNotas] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState(null);
  const dialogoRef = useRef(null);
  const refs = { nombre: useRef(null), telefono: useRef(null), direccion: useRef(null), acepta: useRef(null) };

  // Mientras se crea la reserva no se cierra: la respuesta llegaría con el modal ya cerrado.
  useDialogoModal(true, dialogoRef, () => {
    if (!enviando) onClose();
  });

  const conDireccion = seleccion.entrega === 'domicilio' || seleccion.recogida === 'domicilio';

  const etiquetaDireccion = (entrega, recogida) => {
    if (entrega === 'domicilio' && recogida === 'domicilio') return t('reservas.dirEntregaRecogida');
    return entrega === 'domicilio' ? t('reservas.dirEntrega') : t('reservas.dirRecogida');
  };

  // El aviso rojo de un campo se quita en cuanto el campo se arregla, sin esperar a pulsar Pagar otra vez.
  const quitarError = (campo, arreglado) => {
    if (arreglado) setErrores((e) => (e[campo] ? { ...e, [campo]: undefined } : e));
  };

  const validar = () => {
    const nuevos = {};
    if (!nombre.trim()) nuevos.nombre = t('reservas.errNombre');
    if (!telefono.trim()) nuevos.telefono = t('reservas.errTelefono');
    if (conDireccion && !direccion.trim()) nuevos.direccion = t('reservas.errDireccion');
    if (!acepta) nuevos.acepta = t('reservas.errAcepta');
    return nuevos;
  };

  const enviar = async (event) => {
    event.preventDefault();
    if (enviando) return;
    const nuevos = validar();
    setErrores(nuevos);
    const primero = ORDEN_CAMPOS.find((campo) => nuevos[campo]);
    if (primero) {
      refs[primero].current.focus();
      return;
    }

    setEnviando(true);
    setFallo(null);
    const contacto = { nombre: nombre.trim(), telefono: telefono.trim() };
    if (conDireccion) contacto.direccion = direccion.trim();
    if (notas.trim()) contacto.notas = notas.trim();
    const { data, error, status, codigo } = await crearSesionPagoReserva({
      mueble_id: mueble.id,
      ...seleccion,
      contacto,
      acepta_condiciones: true
    });

    if (data?.url) {
      window.location.assign(data.url);
      return;
    }
    setEnviando(false);
    if (status === 409) {
      onConflicto(error, codigo);
      return;
    }
    if (status === 401) {
      setFallo({ mensaje: sesionCaducada(lang), sesion: true });
      return;
    }
    if (status === 403 && codigo === 'email_no_verificado') {
      setFallo({ mensaje: confirmaEmailParaReservar(lang), verificar: true });
      return;
    }
    setFallo({ mensaje: error || t('reservas.sinPago') });
  };

  const campo = (nombreCampo, etiqueta, entrada) => {
    const idCampo = `${id}-${nombreCampo}`;
    const idError = `${idCampo}-error`;
    return (
      <div className="reserva-campo">
        <label htmlFor={idCampo}>{etiqueta}</label>
        {entrada({
          id: idCampo,
          ref: refs[nombreCampo],
          'aria-invalid': errores[nombreCampo] ? true : undefined,
          'aria-describedby': errores[nombreCampo] ? idError : undefined
        })}
        {errores[nombreCampo] && (
          <span id={idError} className="reserva-campo-error">
            {errores[nombreCampo]}
          </span>
        )}
      </div>
    );
  };

  const errorAcepta = errores.acepta ? `${id}-acepta-error` : undefined;
  const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);

  return (
    <div className="reserva-modal-fondo">
      <div
        className="reserva-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        tabIndex={-1}
        ref={dialogoRef}
      >
        <div className="reserva-modal-cabecera">
          <h2 id={`${id}-titulo`}>{t('reservas.confirmaTitulo')}</h2>
          <button type="button" className="reserva-modal-cerrar" onClick={onClose} disabled={enviando} aria-label={t('reservas.cerrar')}>
            ✕
          </button>
        </div>

        <div className="reserva-modal-cuerpo">
          <section className="reserva-modal-resumen" aria-label={t('reservas.resumenAria')}>
            <p className="reserva-modal-pieza">{nombrePieza}</p>
            <dl className="reserva-modal-fechas">
              <div>
                <dt>{t('reservas.entrega')}</dt>
                <dd>
                  {fechaLarga(seleccion.fecha_inicio, lang)}, {t('reservas.aLas')} {seleccion.hora_entrega}, {modoTrayecto(seleccion.entrega, lang)}
                </dd>
              </div>
              <div>
                <dt>{t('reservas.recogida')}</dt>
                <dd>
                  {fechaLarga(seleccion.fecha_fin, lang)}, {t('reservas.aLas')} {seleccion.hora_recogida}, {modoTrayecto(seleccion.recogida, lang)}
                </dd>
              </div>
            </dl>
            <DesgloseReserva presupuesto={presupuesto} />
          </section>

          <form className="reserva-modal-form" onSubmit={enviar} noValidate>
            <h3>{t('reservas.tusDatos')}</h3>
            {campo('nombre', t('reservas.nombreApellidos'), (props) => (
              <input
                {...props}
                type="text"
                autoComplete="name"
                maxLength={MAX.nombre}
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value);
                  quitarError('nombre', e.target.value.trim());
                }}
              />
            ))}
            {campo('telefono', t('reservas.telefono'), (props) => (
              <input
                {...props}
                type="tel"
                autoComplete="tel"
                maxLength={MAX.telefono}
                value={telefono}
                onChange={(e) => {
                  setTelefono(e.target.value);
                  quitarError('telefono', e.target.value.trim());
                }}
              />
            ))}
            {conDireccion &&
              campo('direccion', etiquetaDireccion(seleccion.entrega, seleccion.recogida), (props) => (
                <textarea
                  {...props}
                  rows={2}
                  autoComplete="street-address"
                  maxLength={MAX.direccion}
                  value={direccion}
                  onChange={(e) => {
                    setDireccion(e.target.value);
                    quitarError('direccion', e.target.value.trim());
                  }}
                />
              ))}
            <div className="reserva-campo">
              <label htmlFor={`${id}-notas`}>{t('reservas.notasOpcional')}</label>
              <textarea
                id={`${id}-notas`}
                rows={2}
                maxLength={MAX.notas}
                placeholder={t('reservas.notasPlaceholder')}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
              />
            </div>

            <div className="reserva-acepta">
              <input
                id={`${id}-acepta`}
                type="checkbox"
                ref={refs.acepta}
                checked={acepta}
                onChange={(e) => {
                  setAcepta(e.target.checked);
                  quitarError('acepta', e.target.checked);
                }}
                aria-invalid={errores.acepta ? true : undefined}
                aria-describedby={errorAcepta}
              />
              <label htmlFor={`${id}-acepta`}>
                {t('reservas.aceptoPre')}{' '}
                <Link to="/terminos" target="_blank" rel="noopener noreferrer">
                  {t('reservas.condicionesAlquiler')}
                </Link>
              </label>
            </div>
            {errores.acepta && (
              <span id={errorAcepta} className="reserva-campo-error">
                {errores.acepta}
              </span>
            )}

            {fallo && (
              <div className="reserva-cliente-error" role="alert">
                <p>{fallo.mensaje}</p>
                {fallo.sesion && (
                  <button type="button" className="reserva-enlace" onClick={onPedirSesion}>
                    {t('reservas.iniciarSesion')}
                  </button>
                )}
              </div>
            )}
            {fallo?.verificar && <PedirEnlaceVerificacion />}

            <button type="submit" className="reserva-modal-pagar" disabled={enviando}>
              {enviando ? t('reservas.conectandoPago') : t('reservas.pagarImporte', { importe: eurosDeCentimos(presupuesto.importe_total_centimos) })}
            </button>
            <p className="reserva-modal-nota">
              {t('reservas.modalNota')}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ReservaModal;
