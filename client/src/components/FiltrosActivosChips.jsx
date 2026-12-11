import '../styles/FiltrosActivosChips.css';

const ETIQUETAS_ORDEN = {
  referencia_asc: 'Referencia (A-Z)',
  referencia_desc: 'Referencia (Z-A)',
  menor: 'Precio: Menor a Mayor',
  mayor: 'Precio: Mayor a Menor'
};

export default function FiltrosActivosChips({
  categoria = '',
  favoritos = false,
  busqueda = '',
  material = '',
  epoca = '',
  modalidad = '',
  precioMax = '',
  soloDisponibles = false,
  orden = 'recomendados',
  onQuitar,
  onLimpiarTodo
}) {
  const chips = [];

  if (favoritos) {
    chips.push({ clave: 'favorites', etiqueta: 'Catálogo', valor: 'Favoritos' });
  } else if (categoria) {
    chips.push({ clave: 'categoria', etiqueta: 'Catálogo', valor: categoria });
  }

  if (busqueda.trim()) {
    chips.push({ clave: 'q', etiqueta: 'Búsqueda', valor: busqueda.trim() });
  }

  if (material) {
    chips.push({ clave: 'material', etiqueta: 'Material', valor: material });
  }

  if (epoca) {
    chips.push({ clave: 'epoca', etiqueta: 'Época', valor: epoca });
  }

  if (modalidad === 'compra' || modalidad === 'alquiler') {
    chips.push({
      clave: 'modalidad',
      etiqueta: 'Modalidad',
      valor: modalidad === 'compra' ? 'En venta' : 'En alquiler'
    });
  }

  if (precioMax !== '' && Number(precioMax) > 0) {
    chips.push({ clave: 'precioMax', etiqueta: 'Precio máx.', valor: `${precioMax} €` });
  }

  if (soloDisponibles) {
    chips.push({ clave: 'disponible', etiqueta: 'Disponible', valor: 'Solo disponibles' });
  }

  if (orden && orden !== 'recomendados') {
    chips.push({ clave: 'orden', etiqueta: 'Orden', valor: ETIQUETAS_ORDEN[orden] || orden });
  }

  if (chips.length === 0) return null;

  return (
    <div className="filtros-activos" role="region" aria-label="Filtros activos">
      <ul className="filtros-activos-lista">
        {chips.map((chip) => (
          <li key={chip.clave}>
            <button
              type="button"
              className="filtro-chip"
              onClick={() => onQuitar?.(chip.clave)}
              aria-label={`Quitar filtro ${chip.etiqueta}: ${chip.valor}`}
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
        Limpiar todo
      </button>
    </div>
  );
}
