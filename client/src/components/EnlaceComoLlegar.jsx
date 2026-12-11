import { URL_COMO_LLEGAR } from '../utils/direccion';
import { useIdioma } from '../context/LanguageContext';

// Pin de localización + «Cómo llegar», que abre la dirección en Google Maps en otra pestaña.
const EnlaceComoLlegar = ({ className = '' }) => {
  const { t } = useIdioma();
  return (
    <a
      href={URL_COMO_LLEGAR}
      target="_blank"
      rel="noopener noreferrer"
      className={`enlace-como-llegar ${className}`.trim()}
      aria-label={t('mapLink.aria')}
    >
      <svg className="enlace-como-llegar-pin" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"
        />
      </svg>
      {t('mapLink.texto')}
    </a>
  );
};

export default EnlaceComoLlegar;
