import { parsearDimensiones } from '../utils/parsearDimensiones';
import '../styles/EscalaVisual.css';

const ALTURA_HUMANA_CM = 175;
const SUELO_Y = 144;
const ALTO_MAX_PX = 112;
const ANCHO_MAX_PIEZA_PX = 160;

export default function EscalaVisual({ medidas, descripcion, nombre = 'la pieza', dimensiones = null }) {
  const dims = dimensiones || parsearDimensiones(medidas, descripcion);
  if (!dims) return null;

  const altoCm = dims.alto ?? dims.ancho ?? dims.fondo;
  if (!altoCm) return null;

  const anchoVisualCm = dims.ancho ?? Math.min(altoCm, 80);
  const escala = Math.min(
    ALTO_MAX_PX / Math.max(ALTURA_HUMANA_CM, altoCm),
    ANCHO_MAX_PIEZA_PX / Math.max(anchoVisualCm, 40)
  );

  const personaAltoPx = Math.round(ALTURA_HUMANA_CM * escala * 10) / 10;
  const personaAnchoPx = Math.max(18, Math.round(44 * escala * 10) / 10);
  const piezaAltoPx = Math.max(8, Math.round(altoCm * escala * 10) / 10);
  const piezaAnchoPx = Math.max(16, Math.round(anchoVisualCm * escala * 10) / 10);

  const personaCentroX = 54;
  const personaTopY = SUELO_Y - personaAltoPx;
  const cabezaRadio = Math.max(3, personaAltoPx * 0.065);
  const cabezaCy = personaTopY + cabezaRadio;
  const hombroY = personaTopY + personaAltoPx * 0.16;
  const caderaY = personaTopY + personaAltoPx * 0.52;
  const medioTorso = personaAnchoPx * 0.34;
  const medioPie = personaAnchoPx * 0.22;

  const piezaX = 116;
  const piezaY = SUELO_Y - piezaAltoPx;

  const partesEtiqueta = [];
  if (dims.ancho != null) partesEtiqueta.push(`${dims.ancho} cm ancho`);
  if (dims.fondo != null) partesEtiqueta.push(`${dims.fondo} cm fondo`);
  if (dims.alto != null) partesEtiqueta.push(`${dims.alto} cm alto`);
  const resumenMedidas = partesEtiqueta.join(' · ');

  return (
    <figure className="escala-visual">
      <figcaption className="escala-visual-titulo">
        Escala aproximada frente a una persona ({ALTURA_HUMANA_CM} cm)
      </figcaption>
      <svg
        className="escala-visual-svg"
        viewBox="0 0 320 176"
        role="img"
        aria-label={`Escala visual de ${nombre}: ${resumenMedidas} frente a una figura humana de ${ALTURA_HUMANA_CM} cm`}
      >
        {/* Línea de suelo */}
        <line
          x1="16"
          y1={SUELO_Y}
          x2="304"
          y2={SUELO_Y}
          className="escala-suelo"
        />

        {/* Cota de la figura humana (175 cm) */}
        <line x1="24" y1={personaTopY} x2="24" y2={SUELO_Y} className="escala-cota" />
        <line x1="20" y1={personaTopY} x2="28" y2={personaTopY} className="escala-cota" />
        <line x1="20" y1={SUELO_Y} x2="28" y2={SUELO_Y} className="escala-cota" />
        <text x="18" y={personaTopY + personaAltoPx / 2 + 3} textAnchor="end" className="escala-texto-cota" transform={`rotate(-90 18 ${personaTopY + personaAltoPx / 2})`}>
          {ALTURA_HUMANA_CM} cm
        </text>

        {/* Silueta humana simplificada */}
        <g className="escala-persona" aria-hidden="true">
          <circle cx={personaCentroX} cy={cabezaCy} r={cabezaRadio} />
          <path
            d={`
              M ${personaCentroX - medioTorso} ${hombroY}
              Q ${personaCentroX} ${hombroY - 4} ${personaCentroX + medioTorso} ${hombroY}
              L ${personaCentroX + medioTorso * 0.72} ${caderaY}
              L ${personaCentroX + medioPie} ${SUELO_Y}
              L ${personaCentroX + 3} ${SUELO_Y}
              L ${personaCentroX} ${caderaY + personaAltoPx * 0.06}
              L ${personaCentroX - 3} ${SUELO_Y}
              L ${personaCentroX - medioPie} ${SUELO_Y}
              L ${personaCentroX - medioTorso * 0.72} ${caderaY}
              Z
            `}
          />
        </g>

        {/* Silueta proporcional de la pieza */}
        <rect
          x={piezaX}
          y={piezaY}
          width={piezaAnchoPx}
          height={piezaAltoPx}
          rx="2"
          className="escala-pieza"
        />

        {/* Cota de alto de la pieza */}
        {dims.alto != null && (
          <g>
            <line
              x1={piezaX + piezaAnchoPx + 10}
              y1={piezaY}
              x2={piezaX + piezaAnchoPx + 10}
              y2={SUELO_Y}
              className="escala-cota escala-cota--pieza"
            />
            <line
              x1={piezaX + piezaAnchoPx + 6}
              y1={piezaY}
              x2={piezaX + piezaAnchoPx + 14}
              y2={piezaY}
              className="escala-cota escala-cota--pieza"
            />
            <line
              x1={piezaX + piezaAnchoPx + 6}
              y1={SUELO_Y}
              x2={piezaX + piezaAnchoPx + 14}
              y2={SUELO_Y}
              className="escala-cota escala-cota--pieza"
            />
            <text
              x={piezaX + piezaAnchoPx + 18}
              y={piezaY + piezaAltoPx / 2 + 3}
              className="escala-texto-pieza"
            >
              {`${dims.alto} cm`}
            </text>
          </g>
        )}

        {/* Cota de ancho de la pieza */}
        {dims.ancho != null && (
          <g>
            <line
              x1={piezaX}
              y1={SUELO_Y + 10}
              x2={piezaX + piezaAnchoPx}
              y2={SUELO_Y + 10}
              className="escala-cota escala-cota--pieza"
            />
            <text
              x={piezaX + piezaAnchoPx / 2}
              y={SUELO_Y + 24}
              textAnchor="middle"
              className="escala-texto-pieza"
            >
              {dims.fondo != null ? `${dims.ancho} × ${dims.fondo} cm` : `${dims.ancho} cm`}
            </text>
          </g>
        )}
      </svg>
      <p className="escala-visual-leyenda">{resumenMedidas}</p>
    </figure>
  );
}
