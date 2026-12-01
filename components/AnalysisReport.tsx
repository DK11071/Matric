import Link from "next/link";
import { PropertyChart, type ChartCandidate } from "@/components/PropertyChart";
import { computeAnalysis, formatIndexTerms, formatNumber, formatRange, type ComputedCandidate } from "@/lib/analysis/compute";
import { PROPERTIES, PROPERTY_KEYS, type PropertyKey } from "@/lib/analysis/properties";
import type { Analysis } from "@/lib/analysis/schema";

const FEASIBILITY = { good: "Good", moderate: "Moderate", poor: "Poor" } as const;
const LIMIT_WORDS = { at_least: "≥", at_most: "≤" } as const;

function List({ items, empty = "None identified." }: { items: string[]; empty?: string }) {
  if (items.length === 0) return <p className="hint">{empty}</p>;
  return (
    <ul className="bullets">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function ScreeningBadge({ candidate }: { candidate: ComputedCandidate }) {
  if (candidate.screening.length === 0) return <span className="badge">No limits</span>;
  if (candidate.passesScreening === null) return <span className="badge">No data</span>;
  return candidate.passesScreening ? (
    <span className="badge ok">✓ Passes</span>
  ) : (
    <span className="badge bad">✕ Fails</span>
  );
}

/**
 * Paid plans get the interactive chart and manufacturing checks. The server
 * decides this, and free reports never receive the manufacturing notes.
 */
export function AnalysisReport({ analysis, paid }: { analysis: Analysis; paid: boolean }) {
  const computed = computeAnalysis(analysis);
  const byName = new Map(analysis.candidates.map((c) => [c.name, c]));
  // Colour slots follow the model's listing order, so they never change with ranking or axes.
  const slotOf = (c: ComputedCandidate) => ((c.modelRank - 1) % 6) + 1;

  const indexKeys = computed.index.terms.map((t) => t.property);
  const screenKeys = computed.candidates[0]?.screening.map((s) => s.property) ?? [];
  const tableKeys = PROPERTY_KEYS.filter((k) => indexKeys.includes(k) || screenKeys.includes(k) || k === "density" || k === "price")
    .filter((k) => computed.candidates.some((c) => c.properties[k]))
    .slice(0, 5);

  const chartCandidates: ChartCandidate[] = computed.candidates.map((c) => ({
    name: c.name,
    rank: c.rank,
    slot: slotOf(c),
    properties: c.properties,
    index: c.index,
  }));

  const recommended = computed.recommended;
  const top = computed.topByIndex;
  const candidateWarnings = computed.candidates.flatMap((c) => c.warnings.map((w) => `${c.name}: ${w}`));
  const reorder = computed.candidates.some((c) => c.rank !== c.modelRank);

  return (
    <div className="report">
      <section className="report-section" aria-labelledby="summary">
        <h2 id="summary">Problem summary</h2>
        <p className="lede-sm">{analysis.summary}</p>
        <div className="framing">
          <div>
            <h3>Function</h3>
            <p>{analysis.framing.function}</p>
          </div>
          <div>
            <h3>Constraints</h3>
            <List items={analysis.framing.constraints} />
          </div>
          <div>
            <h3>Objectives</h3>
            <List items={analysis.framing.objectives} />
          </div>
          <div>
            <h3>Free variables</h3>
            <List items={analysis.framing.freeVariables} />
          </div>
        </div>
      </section>

      <section className="report-section two-col" aria-labelledby="assumptions">
        <div>
          <h2 id="assumptions">Assumptions</h2>
          <ul className="assumptions">
            {analysis.assumptions.map((a, i) => (
              <li key={i}>
                <span className={a.source === "assumed" ? "tag assumed" : "tag stated"}>
                  {a.source === "assumed" ? "Assumed" : "From brief"}
                </span>
                {a.statement}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Missing requirements</h2>
          <List items={analysis.missingRequirements} empty="The brief covers what's needed." />
        </div>
      </section>

      <section className="report-section" aria-labelledby="index">
        <h2 id="index">Performance index</h2>
        <div className="index-card">
          <p className="label">
            {analysis.performanceIndex.name} · {analysis.performanceIndex.goal === "maximize" ? "Maximize" : "Minimize"}
          </p>
          <p className="equation">{analysis.performanceIndex.expression}</p>
          {computed.index.valid && (
            <p className="hint">
              Evaluated by Matric as{" "}
              <span className="mono">
                M = {formatIndexTerms(computed.index.terms.map((t) => ({ symbol: PROPERTIES[t.property].symbol, exponent: t.exponent })))}
              </span>{" "}
              in {computed.index.unit}. {computed.index.goal === "maximize" ? "Higher" : "Lower"} values are better.
            </p>
          )}
        </div>
        <h3>Derivation</h3>
        <ol className="steps">
          {analysis.performanceIndex.derivation.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        <p>{analysis.performanceIndex.explanation}</p>
        {analysis.screeningLimits.length > 0 && (
          <>
            <h3>Screening limits</h3>
            <ul className="bullets">
              {analysis.screeningLimits.map((limit, i) => {
                const spec = PROPERTIES[limit.property as PropertyKey];
                return (
                  <li key={i}>
                    <span className="mono">
                      {spec.symbol} {LIMIT_WORDS[limit.limit]} {formatNumber(limit.value)} {spec.unit}
                    </span>{" "}
                    — {limit.reason}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section className="report-section" aria-labelledby="comparison">
        <h2 id="comparison">Ranked comparison</h2>
        <p className="hint">
          Ranked by Matric&apos;s own calculation of the index from each material&apos;s property range
          {analysis.screeningLimits.length ? ", after applying the screening limits" : ""}.
          {reorder ? " This differs from the AI's original order in places." : ""}
        </p>
        <div className="table-scroll">
          <table className="compare">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Material</th>
                <th scope="col" className="num">Index M{computed.index.unit ? ` (${computed.index.unit})` : ""}</th>
                {tableKeys.map((k) => (
                  <th scope="col" className="num" key={k}>
                    {PROPERTIES[k].symbol} ({PROPERTIES[k].unit})
                  </th>
                ))}
                <th scope="col">Screening</th>
              </tr>
            </thead>
            <tbody>
              {computed.candidates.map((c) => (
                <tr key={c.name} className={c === recommended ? "recommended" : undefined}>
                  <td className="num">{c.rank}</td>
                  <td>
                    <span className={`swatch s${slotOf(c)}`} aria-hidden="true" />
                    {c.name}
                    {c === recommended && <span className="badge accent">Recommended</span>}
                    <span className="family">{c.family}</span>
                  </td>
                  <td className="num">
                    {c.index ? (
                      <>
                        <strong>{formatNumber(c.index.mid)}</strong>
                        <span className="range">{formatNumber(c.index.low)}–{formatNumber(c.index.high)}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  {tableKeys.map((k) => (
                    <td className="num" key={k}>{formatRange(c.properties[k])}</td>
                  ))}
                  <td><ScreeningBadge candidate={c} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="report-section" aria-labelledby="chart">
        <h2 id="chart">Property chart</h2>
        <PropertyChart
          candidates={chartCandidates}
          indexTerms={computed.index.terms}
          indexGoal={computed.index.goal}
          indexUnit={computed.index.unit}
          reference={(top ?? recommended)?.name}
          interactive={paid}
        />
        {!paid && (
          <p className="locked">
            Switching chart axes is part of Designer. <Link href="/account">Upgrade</Link> to explore other properties.
          </p>
        )}
      </section>

      <section className="report-section" aria-labelledby="candidates">
        <h2 id="candidates">Candidate materials</h2>
        <div className="cards">
          {computed.candidates.map((c) => {
            const source = byName.get(c.name)!;
            const keys = PROPERTY_KEYS.filter((k) => c.properties[k]);
            return (
              <article className="material-card" key={c.name}>
                <header>
                  <span className="rank">#{c.rank}</span>
                  <div>
                    <h3>
                      <span className={`swatch s${slotOf(c)}`} aria-hidden="true" />
                      {c.name}
                    </h3>
                    <p className="label">
                      {c.family} · Index {c.index ? formatNumber(c.index.mid) : "n/a"}
                      {paid && <> · Manufacturing: {FEASIBILITY[source.manufacturing.feasibility]}</>}
                    </p>
                  </div>
                </header>
                <table className="props">
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k}>
                        <th scope="row">{PROPERTIES[k].label}</th>
                        <td className="num">{formatRange(c.properties[k])}</td>
                        <td className="unit">{PROPERTIES[k].unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="pros-cons">
                  <div>
                    <h4>Advantages</h4>
                    <List items={source.advantages} />
                  </div>
                  <div>
                    <h4>Disadvantages</h4>
                    <List items={source.disadvantages} />
                  </div>
                </div>
                <dl className="considerations">
                  <dt>Manufacturing</dt>
                  <dd>{paid ? source.manufacturing.notes : "Manufacturing checks are part of Designer."}</dd>
                  <dt>Cost</dt>
                  <dd>{source.cost}</dd>
                  <dt>Environmental</dt>
                  <dd>{source.environmental}</dd>
                  <dt>Durability</dt>
                  <dd>{source.durability}</dd>
                </dl>
                {c.screening.some((s) => s.pass === false) && (
                  <p className="field-error">
                    Fails:{" "}
                    {c.screening
                      .filter((s) => s.pass === false)
                      .map((s) => `${PROPERTIES[s.property].symbol} ${LIMIT_WORDS[s.limit]} ${formatNumber(s.value)} ${PROPERTIES[s.property].unit}`)
                      .join(", ")}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="report-section recommendation" aria-labelledby="recommendation">
        <h2 id="recommendation">Recommendation</h2>
        <p className="recommended-name">{analysis.recommendation.material}</p>
        <p>{analysis.recommendation.justification}</p>
        {recommended && top && recommended !== top && (
          <p className="notice">
            On the performance index alone, <strong>{top.name}</strong> ranks first. The recommendation above also weighs
            cost, manufacturing and durability.
          </p>
        )}
        <h3>Before you commit</h3>
        <List items={analysis.recommendation.nextSteps} />
      </section>

      <section className="report-section data-note" aria-labelledby="data-note">
        <h2 id="data-note">About this data</h2>
        <p>
          Property values are approximate typical ranges generated by AI for generic grades. They are not certified or
          supplier data, and no sources are cited. Matric calculates every index value and ranking from these ranges
          and checks units against expected bounds. Confirm final values with supplier datasheets or testing before
          using them in a design.
        </p>
        {(computed.warnings.length > 0 || candidateWarnings.length > 0) && (
          <>
            <h3>Checks that flagged something</h3>
            <List items={[...computed.warnings, ...candidateWarnings]} />
          </>
        )}
      </section>
    </div>
  );
}
