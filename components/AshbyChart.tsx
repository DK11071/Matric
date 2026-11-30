/** Modulus–density chart from the original landing page, converted to JSX unchanged. */
export function AshbyChart() {
  return (
    <figure className="chart">
      <svg viewBox="0 0 520 400" role="img" aria-labelledby="chart-title chart-desc">
        <title id="chart-title">Material property chart of Young&apos;s modulus against density</title>
        <desc id="chart-desc">
          Log-log chart of material families. A dashed selection line rises to the upper left. Carbon fibre
          composite sits on the line, while aluminium, titanium and steel fall to its right.
        </desc>

        <g>
          {[20, 76.7, 133.3, 190, 246.7, 303.3, 360].map((y) => (
            <line key={`h${y}`} className="grid-line" x1="60" x2="510" y1={y} y2={y} />
          ))}
          {[60, 185.7, 311.4, 437.1].map((x) => (
            <line key={`v${x}`} className="grid-line" x1={x} x2={x} y1="20" y2="360" />
          ))}
        </g>

        <g className="tick" textAnchor="end">
          <text x="53" y="24">1000</text>
          <text x="53" y="81">100</text>
          <text x="53" y="137">10</text>
          <text x="53" y="194">1</text>
          <text x="53" y="251">0.1</text>
          <text x="53" y="307">0.01</text>
          <text x="53" y="364">0.001</text>
        </g>
        <g className="tick" textAnchor="middle">
          <text x="60" y="377">0.01</text>
          <text x="185.7" y="377">0.1</text>
          <text x="311.4" y="377">1</text>
          <text x="437.1" y="377">10</text>
        </g>
        <text className="axis" x="285" y="396" textAnchor="middle">Density (g/cm³)</text>
        <text className="axis" transform="translate(13 190) rotate(-90)" textAnchor="middle">
          Young&apos;s modulus (GPa)
        </text>

        <ellipse className="fam" cx="186" cy="275" rx="88" ry="85" />
        <ellipse className="fam" cx="320" cy="303" rx="17" ry="57" />
        <ellipse className="fam" cx="330" cy="181.5" rx="25" ry="48" />
        <ellipse className="fam" cx="267" cy="159" rx="44" ry="48" />
        <ellipse className="fam" cx="341" cy="91" rx="22" ry="31" />
        <ellipse className="fam" cx="407" cy="65" rx="67" ry="34" />
        <ellipse className="fam" cx="380" cy="42" rx="28" ry="22" />

        <text className="fam-label" x="186" y="279" textAnchor="middle">Foams</text>
        <text className="fam-label" x="345" y="307">Elastomers</text>
        <text className="fam-label" x="360" y="186">Polymers</text>
        <text className="fam-label" x="264" y="180" textAnchor="middle">Woods</text>
        <text className="fam-label" x="314" y="66" textAnchor="end">Composites</text>
        <text className="fam-label" x="432" y="112" textAnchor="middle">Metals</text>
        <text className="fam-label" x="414" y="30">Ceramics</text>

        <line className="guide" x1="60" y1="322.6" x2="395.6" y2="20" />
        <text className="guide-label" x="118" y="244" transform="rotate(-42 118 244)">E^½/ρ = constant</text>

        <circle className="pick" cx="335.3" cy="74.4" r="5" />
        <circle className="pick" cx="365.6" cy="85.7" r="5" />
        <circle className="pick" cx="393.2" cy="76.7" r="5" />
        <circle className="pick" cx="423.9" cy="59.1" r="5" />
      </svg>
      <figcaption>
        Everything on the dashed line performs equally as a light, stiff beam, and anything above and to its left
        does better. The orange points are the four frame materials in the example below. Family regions are
        approximate.
      </figcaption>
    </figure>
  );
}
