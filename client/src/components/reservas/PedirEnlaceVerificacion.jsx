import { useState } from 'react';
import { useIdioma } from '../../context/LanguageContext';
import { reenviarVerificacion } from '../../services/api';

const PedirEnlaceVerificacion = () => {
  const { t } = useIdioma();
  const [correo, setCorreo] = useState({ enviando: false, mensaje: '' });

  const pedir = async () => {
    // aria-disabled y no disabled: el botón no pierde el foco (y con él, el diálogo en el que está).
    if (correo.enviando) return;
    setCorreo({ enviando: true, mensaje: '' });
    const res = await reenviarVerificacion();
    setCorreo({ enviando: false, mensaje: res.error || t('reservas.correoEnviado') });
  };

  return (
    <div className="reserva-verificar">
      <p>{t('reservas.pedirEnlaceTexto')}</p>
      <button type="button" className="reserva-enlace" onClick={pedir} aria-disabled={correo.enviando || undefined}>
        {correo.enviando ? t('reservas.enviando') : t('reservas.enviarEnlace')}
      </button>
      {/* Siempre en la página, vacía al principio: una región viva que nace con el texto no se anuncia. */}
      <p role="status">{correo.mensaje}</p>
    </div>
  );
};

export default PedirEnlaceVerificacion;
