// client/src/components/ProductsTable.jsx
//
// Vista de inventario compacta del catálogo (alternativa a la cuadrícula de ProductCard).
// Es la misma tabla en escritorio y en móvil: no hay dos componentes ni dos renders
// distintos, solo CSS (en Catalog.css) que reflowa cada fila de "columnas en línea" a
// "miniatura + columna apilada" por debajo de 768px. Se usan roles ARIA de tabla (no un
// <table> real) porque el reflow a tarjeta en móvil coloca cada celda en la rejilla de la
// fila, y un <table> no deja moverlas así.
//
// Accesibilidad (H10): cada celda es hija directa de su fila, sin contenedores intermedios
// ni `display: contents`, que algunos lectores de pantalla no tratan bien. La tarjeta móvil se
// consigue colocando las celdas en la rejilla (grid-row / grid-column), no agrupándolas. Y
// cada columna tiene cabecera con nombre, aunque no se vea ("Foto", "Acción"): si faltara
// alguna, el lector anunciaría cada celda con la cabecera de la columna siguiente.
import { useState } from 'react';
import { useIdioma } from '../context/LanguageContext';
import { traducirCampoMueble } from '../i18n/traducciones';
import { formatPrice, textoPrecio, tienePrecio, textoSinPrecio } from '../utils/format';
import { PLACEHOLDER_IMG, miniatura } from '../utils/images';
import QuickViewModal from './QuickViewModal';
// Estilos en Catalog.css (archivo existente), no en una hoja nueva: esta tabla es una
// vista alternativa DEL catálogo, no un componente independiente con identidad propia.
import '../styles/Catalog.css';
import ReferenciaProducto from './ReferenciaProducto';

const CLAVE_ESTADO = {
  disponible: 'product.disponible',
  vendido: 'product.vendido',
  alquilado: 'product.alquilado',
};

const ProductsTable = ({ productos }) => {
  const [muebleActivo, setMuebleActivo] = useState(null);
  const { lang, t } = useIdioma();

  return (
    <>
      <div className="products-table" role="table" aria-label={t('table.ariaLabel')}>
        <div className="products-table-headrow" role="row">
          <div className="products-table-cell products-table-col-thumb" role="columnheader">
            <span className="products-table-sr-only">{t('table.foto')}</span>
          </div>
          <div className="products-table-cell products-table-col-nombre" role="columnheader">{t('table.nombre')}</div>
          <div className="products-table-cell products-table-col-categoria" role="columnheader">{t('table.categoria')}</div>
          <div className="products-table-cell products-table-col-precio" role="columnheader">{t('table.precioVenta')}</div>
          <div className="products-table-cell products-table-col-alquiler" role="columnheader">{t('table.precioAlquilerDia')}</div>
          <div className="products-table-cell products-table-col-estado" role="columnheader">{t('table.estado')}</div>
          <div className="products-table-cell products-table-col-accion" role="columnheader">
            <span className="products-table-sr-only">{t('table.accion')}</span>
          </div>
        </div>

        {productos.map((mueble) => {
          const estado = mueble.estado || 'disponible';
          // La miniatura de 400 px si la foto la tiene (H61): aquí se pinta todavía más pequeña.
          const imageUrl = mueble.imagenes && mueble.imagenes.length > 0 ? miniatura(mueble.imagenes[0]) : PLACEHOLDER_IMG;
          const nombrePieza = traducirCampoMueble(mueble, 'nombre', lang);
          const categoriaPieza = traducirCampoMueble(mueble, 'categoria', lang);

          return (
            <div
              key={mueble.id}
              role="row"
              className="products-table-row"
              onClick={() => setMuebleActivo(mueble)}
            >
              <div className="products-table-cell products-table-col-thumb" role="cell">
                <img src={imageUrl} alt={nombrePieza || t('product.muebleAlt')} loading="lazy" decoding="async" />
              </div>

              <div className="products-table-cell products-table-col-nombre" role="cell">
                {/* Con referencia, el nombre va en su propio <span> y la referencia debajo (A6) */}
                {mueble.referencia ? (
                  <>
                    <span>{nombrePieza}</span>
                    <ReferenciaProducto referencia={mueble.referencia} />
                  </>
                ) : nombrePieza}
              </div>
              <div className="products-table-cell products-table-col-categoria" role="cell">{categoriaPieza || '—'}</div>
              <div className="products-table-cell products-table-col-precio" role="cell">
                {mueble.precio_venta ? `${formatPrice(mueble.precio_venta)} €` : (tienePrecio(mueble) ? '—' : textoSinPrecio(lang))}
              </div>
              <div className="products-table-cell products-table-col-alquiler" role="cell">
                {mueble.precio_alquiler_dia ? t('header.precioDia', { precio: formatPrice(mueble.precio_alquiler_dia) }) : '—'}
              </div>
              {/* Solo visible en la tarjeta móvil (CSS): precio único con el mismo
                  respaldo venta→alquiler→"Consultar" que usan ProductCard/QuickViewModal. En
                  escritorio está oculta con display:none, y tampoco la ve un lector de pantalla. */}
              <div className="products-table-cell products-table-col-precio-movil" role="cell">
                {textoPrecio(mueble, lang)}
              </div>
              <div className="products-table-cell products-table-col-estado" role="cell">
                <span className={`products-table-badge products-table-badge--${estado}`}>
                  {CLAVE_ESTADO[estado] ? t(CLAVE_ESTADO[estado]) : estado}
                </span>
              </div>
              <div className="products-table-cell products-table-col-accion" role="cell">
                <button
                  type="button"
                  className="products-table-ver-btn"
                  aria-label={t('table.verAria', { nombre: nombrePieza })}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMuebleActivo(mueble);
                  }}
                >
                  {t('table.ver')}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {muebleActivo && (
        <QuickViewModal mueble={muebleActivo} onClose={() => setMuebleActivo(null)} />
      )}
    </>
  );
};

export default ProductsTable;
