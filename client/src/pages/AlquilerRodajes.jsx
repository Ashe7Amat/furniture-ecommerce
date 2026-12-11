import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { BRAND } from '../theme/brand.config';
import '../styles/AlquilerRodajes.css';

const PASOS = [
  {
    numero: '01',
    titulo: 'Selecciona tus piezas',
    descripcion:
      'Explora el catálogo filtrado en alquiler, consulta medidas y referencias o guarda tus favoritas para compartirlas con dirección de arte.'
  },
  {
    numero: '02',
    titulo: 'Confirma fechas y presupuesto',
    descripcion:
      'Indícanos los días de rodaje o evento y el listado de piezas. Verificamos disponibilidad real y cerramos presupuesto y fianza.'
  },
  {
    numero: '03',
    titulo: 'Recogida o entrega en set',
    descripcion:
      `Coordina la carga directa en nuestro almacén de ${BRAND.contacto.ciudad} o solicita transporte especializado hasta la localización.`
  }
];

export default function AlquilerRodajes() {
  const descripcionSeo = `Alquiler de mobiliario y atrezo vintage por días para rodajes, editoriales y eventos en ${BRAND.contacto.ciudad}. Tarifas claras, fianza y logística coordinada en ${BRAND.nombre}.`;

  return (
    <>
      <Seo
        title="Alquiler para rodajes y eventos"
        description={descripcionSeo}
        url="/alquiler-rodajes"
        canonical="/alquiler-rodajes"
      />
      <div className="rodajes-page">
        <div className="rodajes-inner">
          <header className="rodajes-hero">
            <span className="rodajes-eyebrow">Producciones, estilismo y eventos</span>
            <h1 className="rodajes-title">Alquiler para rodajes y eventos</h1>
            <p className="rodajes-lead">
              {`En ${BRAND.nombre} ponemos nuestro fondo de mobiliario y atrezo vintage a disposición de productoras, direcciones de arte, estilistas y estudios en ${BRAND.contacto.ciudad}. Piezas auténticas, listas para cámara y con disponibilidad ágil por días.`}
            </p>
            <div className="rodajes-cta-group">
              <Link to="/catalogo?modalidad=alquiler" className="rodajes-btn rodajes-btn--primary">
                Explorar catálogo en alquiler
              </Link>
              <Link to="/contacto?asunto=alquiler" className="rodajes-btn rodajes-btn--secondary">
                Solicitar presupuesto
              </Link>
            </div>
          </header>

          <section className="rodajes-section" aria-labelledby="rodajes-pasos-titulo">
            <div className="rodajes-section-head">
              <span className="rodajes-section-eyebrow">Flujo de trabajo</span>
              <h2 id="rodajes-pasos-titulo" className="rodajes-section-title">
                Cómo alquilar en tres pasos
              </h2>
            </div>
            <ol className="rodajes-steps-grid">
              {PASOS.map((paso) => (
                <li key={paso.numero} className="rodajes-step-card">
                  <span className="rodajes-step-num" aria-hidden="true">
                    {paso.numero}
                  </span>
                  <h3 className="rodajes-card-title">{paso.titulo}</h3>
                  <p className="rodajes-card-text">{paso.descripcion}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="rodajes-section" aria-labelledby="rodajes-condiciones-titulo">
            <div className="rodajes-section-head">
              <span className="rodajes-section-eyebrow">Condiciones transparentes</span>
              <h2 id="rodajes-condiciones-titulo" className="rodajes-section-title">
                Tarifas, fianza y logística
              </h2>
            </div>
            <div className="rodajes-conditions-grid">
              <article className="rodajes-condition-card">
                <h3 className="rodajes-card-title">Tarifas por días</h3>
                <p className="rodajes-card-text">
                  Cada pieza alquilable muestra su tarifa diaria en la ficha. Para rodajes de varios días, producciones semanales o selecciones amplias elaboramos un presupuesto cerrado ajustado a la duración.
                </p>
              </article>

              <article className="rodajes-condition-card">
                <h3 className="rodajes-card-title">Fianza reembolsable</h3>
                <p className="rodajes-card-text">
                  Todo alquiler requiere una fianza proporcional al valor de las piezas, bloqueada o abonada antes de la salida y devuelta íntegra tras revisar que el mobiliario regresa en el mismo estado.
                </p>
              </article>

              <article className="rodajes-condition-card">
                <h3 className="rodajes-card-title">Recogida o transporte</h3>
                <p className="rodajes-card-text">
                  {`Recogida gratuita bajo cita previa en nuestro almacén (${BRAND.contacto.direccion}, ${BRAND.contacto.codigoPostal} ${BRAND.contacto.ciudad}) con acceso para furgonetas, o envío y retirada coordinados en ${BRAND.contacto.ciudad} y área metropolitana.`}
                </p>
              </article>
            </div>
          </section>

          <section className="rodajes-closing" aria-labelledby="rodajes-cierre-titulo">
            <div className="rodajes-closing-copy">
              <h2 id="rodajes-cierre-titulo" className="rodajes-closing-title">
                ¿Preparando una localización o un editorial?
              </h2>
              <p className="rodajes-closing-text">
                {`Cuéntanos fechas, referencias de interés o necesidades de arte y nuestro equipo de ${BRAND.nombreCorto} te confirmará disponibilidad en el día.`}
              </p>
            </div>
            <div className="rodajes-cta-group">
              <Link to="/catalogo?modalidad=alquiler" className="rodajes-btn rodajes-btn--primary">
                Ver piezas en alquiler
              </Link>
              <Link to="/contacto?asunto=alquiler" className="rodajes-btn rodajes-btn--secondary">
                Contactar para alquiler
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
