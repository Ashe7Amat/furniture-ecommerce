// El desglose del precio de una reserva tal como lo calcula el servidor (GET /api/muebles/:id/presupuesto,
// docs/reservas-diseno.md, 7.2): días × precio por día, descuento, entrega, recogida, la fianza
// reembolsable (R-e) y total. Lo usan la ficha (en vivo, al elegir fechas) y el paso de confirmación.
// Aquí no se calcula nada.
import { useIdioma } from '../../context/LanguageContext';
import { eurosDeCentimos, textoDias } from '../../utils/reservas';
import { modoTrayecto } from './textosReserva';

const Fila = ({ concepto, importe, clase = '' }) => (
  <div className={`reserva-desglose-fila ${clase}`.trim()}>
    <dt>{concepto}</dt>
    <dd>{importe}</dd>
  </div>
);

const DesgloseReserva = ({ presupuesto: p }) => {
  const { lang, t } = useIdioma();
  const importeTrayecto = (centimos) => (centimos > 0 ? eurosDeCentimos(centimos) : t('reservas.gratis'));

  return (
    <>
      <dl className="reserva-desglose">
        <Fila
          concepto={`${textoDias(p.dias, lang)} × ${eurosDeCentimos(p.precio_dia_centimos)}`}
          importe={eurosDeCentimos(p.subtotal_alquiler_centimos)}
        />
        {p.descuento_centimos > 0 && (
          <Fila
            clase="reserva-desglose-fila--descuento"
            concepto={
              p.tramo
                ? t('reservas.descuentoTramo', {
                    porcentaje: p.tramo.porcentaje,
                    dias: textoDias(p.tramo.desde_dias, lang),
                  })
                : t('reservas.descuento')
            }
            importe={`−${eurosDeCentimos(p.descuento_centimos)}`}
          />
        )}
        <Fila concepto={`${t('reservas.entrega')} ${modoTrayecto(p.entrega.modo, lang)}`} importe={importeTrayecto(p.entrega.importe_centimos)} />
        <Fila concepto={`${t('reservas.recogida')} ${modoTrayecto(p.recogida.modo, lang)}`} importe={importeTrayecto(p.recogida.importe_centimos)} />
        {p.fianza?.importe_centimos > 0 && (
          <Fila
            clase="reserva-desglose-fila--fianza"
            concepto={t('reservas.fianza', { porcentaje: p.fianza.porcentaje })}
            importe={eurosDeCentimos(p.fianza.importe_centimos)}
          />
        )}
        <Fila
          clase="reserva-desglose-fila--total"
          concepto={t('reservas.total')}
          importe={
            <>
              {eurosDeCentimos(p.importe_total_centimos)} <span className="reserva-desglose-iva">{t('reservas.ivaIncluido')}</span>
            </>
          }
        />
      </dl>
      {p.fianza?.importe_centimos > 0 && (
        <p className="reserva-desglose-nota">
          {t('reservas.notaFianza')}
        </p>
      )}
    </>
  );
};

export default DesgloseReserva;
