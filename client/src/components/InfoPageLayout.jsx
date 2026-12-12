import Seo from './Seo';
import '../styles/InfoPage.css';

// Título/descripción por página: se define una vez aquí y beneficia a todas las páginas
// de contenido (Sobre Nosotros, Sostenibilidad, Contacto, Legal) que usan este layout --
// antes todas mostraban el mismo título genérico en la pestaña del navegador.
const InfoPageLayout = ({
  eyebrow,
  title,
  tagline,
  wide = false,
  canonical,
  heroImage,
  heroImageMovil,
  heroAlt,
  jsonLd,
  children
}) => {
  const headerContent = (
    <header className={`info-page-header${heroImage ? ' info-page-header--split' : ''}`}>
      <span className="info-eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {tagline && <p className="info-tagline">{tagline}</p>}
    </header>
  );

  return (
    <>
      <Seo title={title} description={tagline} canonical={canonical} jsonLd={jsonLd} />
      <div className="info-page">
        <div className={`info-page-inner ${wide || heroImage ? 'info-page-wide' : ''}`}>
          {heroImage ? (
            <div className="info-hero-split">
              {headerContent}
              <div className="info-hero-media">
                <picture>
                  {heroImageMovil && <source media="(max-width: 767.98px)" srcSet={heroImageMovil} />}
                  <img
                    src={heroImage}
                    alt={heroAlt || title}
                    loading="eager"
                    decoding="async"
                    className="info-hero-img"
                  />
                </picture>
              </div>
            </div>
          ) : (
            headerContent
          )}
          <article className="info-content">{children}</article>
        </div>
      </div>
    </>
  );
};

export default InfoPageLayout;
