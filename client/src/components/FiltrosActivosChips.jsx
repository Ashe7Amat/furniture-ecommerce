import { useIdioma } from '../context/LanguageContext';
import { traducirCategoria } from '../i18n/traducciones';
import '../styles/FiltrosActivosChips.css';

const CLAVES_ORDEN = {
  recientes: 'catalog.ordenRecientes',
  referencia_asc: 'catalog.ordenRefAsc',
  referencia_desc: 'catalog.ordenRefDesc',
  menor: 'catalog.ordenMenor',
  mayor: 'catalog.ordenMayor',
};

export default function FiltrosActivosChips({
  categoria = '',
  favoritos = false,
  busqueda = '',
  material = '',
  epoca = '',
  modalidad = '',
  precioMax = '',
  anchoMax = '',
  soloDisponibles = false,
  orden = 'recomendados',
  onQuitar,
  onLimpiarTodo
}) {
  const { lang, t } = useIdioma();
  const chips = [];

  if (favoritos) {
    chips.push({ clave: 'favorites', etiqueta: t('chips.catalogo'), valor: t('chips.favoritos') });
  } else if (categoria) {
    chips.push({ clave: 'categoria', etiqueta: t('chips.catalogo'), valor: traducirCategoria(categoria, lang) });
  }

  if (busqueda.trim()) {
    chips.push({ clave: 'q', etiqueta: t('chips.busqueda'), valor: busqueda.trim() });
  }

  if (material) {
    chips.push({ clave: 'material', etiqueta: t('chips.material'), valor: material });
  }

  if (epoca) {
    chips.push({ clave: 'epoca', etiqueta: t('chips.epoca'), valor: epoca });
  }

  if (modalidad === 'compra' || modalidad === 'alquiler') {
    chips.push({
      clave: 'modalidad',
      etiqueta: t('chips.modalidad'),
      valor: modalidad === 'compra' ? t('chips.enVenta') : t('chips.enAlquiler')
    });
  }

  if (precioMax !== '' && Number(precioMax) > 0) {
    chips.push({ clave: 'precioMax', etiqueta: t('chips.precioMax'), valor: `${precioMax} €` });
  }

  if (anchoMax !== '' && Number(anchoMax) > 0) {
    chips.push({ clave: 'anchoMax', etiqueta: t('chips.anchoMax'), valor: `${anchoMax} cm` });
  }

  if (soloDisponibles) {
    chips.push({ clave: 'disponible', etiqueta: t('chips.disponible'), valor: t('chips.soloDisponibles') });
  }

  if (orden && orden !== 'recomendados') {
    chips.push({
      clave: 'orden',
      etiqueta: t('chips.orden'),
      valor: CLAVES_ORDEN[orden] ? t(CLAVES_ORDEN[orden]) : orden
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="filtros-activos" role="region" aria-label={t('chips.filtrosActivos')}>
      <ul className="filtros-activos-lista">
        {chips.map((chip) => (
          <li key={chip.clave}>
            <button
              type="button"
              className="filtro-chip"
              onClick={() => onQuitar?.(chip.clave)}
              aria-label={t('chips.quitarFiltroAria', { etiqueta: chip.etiqueta, valor: chip.valor })}
            >
              <span className="filtro-chip-etiqueta">{chip.etiqueta}:</span>
              <span className="filtro-chip-valor">{chip.valor}</span>
              <span className="filtro-chip-cerrar" aria-hidden="true">×</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="filtros-limpiar-btn"
        onClick={onLimpiarTodo}
      >
        {t('chips.limpiarTodo')}
      </button>
    </div>
  );
}
