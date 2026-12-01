import Link from "next/link";
import { AshbyChart } from "@/components/AshbyChart";
import { PlanCard } from "@/components/PlanCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PLANS } from "@/lib/plans";

const EXAMPLE_ROWS = [
  {
    material: "Carbon fibre (CFRP)",
    modulus: "110",
    density: "1.55",
    index: "6.8",
    reasoning: "Best stiffness for its weight, at the highest cost. Layup quality decides the real result.",
  },
  {
    material: "Aluminium 6061-T6",
    modulus: "69",
    density: "2.70",
    index: "3.1",
    reasoning:
      "Strong value for money and easy to form and weld. Has no true fatigue limit, so design for finite life.",
  },
  {
    material: "Titanium Ti-3Al-2.5V",
    modulus: "100",
    density: "4.48",
    index: "2.2",
    reasoning: "Excellent fatigue and corrosion resistance. Expensive to buy and to weld.",
  },
  {
    material: "Steel 4130",
    modulus: "205",
    density: "7.85",
    index: "1.8",
    reasoning: "Heaviest here by this index, but cheap, tough and repairable.",
  },
];

const FEATURES = [
  {
    title: "Plain-language briefs",
    body: "Describe the part the way you'd explain it to a colleague. Matric asks follow-up questions when a requirement is missing.",
  },
  {
    title: "Performance indices",
    body: "Function, constraints and objective are turned into the right index for your problem, with the derivation shown step by step.",
  },
  {
    title: "Interactive property charts",
    body: "Plot candidates on Ashby-style charts, drag the selection line, and watch your shortlist change.",
  },
  {
    title: "Reasoned rankings",
    body: "Every recommendation comes with its strengths, weaknesses and the conditions that would change the answer.",
  },
  {
    title: "Manufacturing checks",
    body: "Flag candidates that don't suit your process, batch size or budget before you've committed to them.",
  },
  {
    title: "Report-ready exports",
    body: "Export the charts, tables and rationale for coursework, design reviews and project documentation.",
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />

      <main id="top">
        <div className="wrap hero">
          <div>
            <h1>Pick the right material, and know why.</h1>
            <p className="lede">
              Matric is an AI-powered materials selection assistant for engineering students and designers. Describe
              what your part has to do, and get a ranked shortlist with the reasoning behind every pick.
            </p>
            <div className="actions">
              <Link className="btn" href="/signup?plan=student">Start free</Link>
              <a className="btn ghost" href="#example">See a worked example</a>
            </div>
            <p className="byline">
              Created by <strong>Drew Keyser</strong>
            </p>
          </div>

          <AshbyChart />
        </div>

        <section id="about">
          <div className="wrap split">
            <h2>From a design brief to a defensible choice</h2>
            <div>
              <p>
                Choosing a material usually means switching between handbooks, datasheets and half-remembered rules of
                thumb. Matric pulls that work into one conversation. Tell it the part&apos;s function, loads,
                environment, budget and manufacturing route in plain language, and it turns them into the constraints
                and objectives that drive a proper selection.
              </p>
              <p>
                It screens out candidates that can&apos;t meet your requirements, ranks the rest with the performance
                index that fits your problem, and explains the trade-offs in terms you can repeat in a design review.
                Students learn the method as they use it. Designers get to a credible shortlist before the first
                prototype.
              </p>
            </div>
          </div>
        </section>

        <section id="example">
          <div className="wrap">
            <h2>A worked example</h2>
            <p className="prompt">
              “I&apos;m designing a bicycle frame. It has to be stiff and as light as possible, and I care about cost
              and fatigue life.”
            </p>
            <div className="table-scroll">
              <table className="example-table">
                <thead>
                  <tr>
                    <th scope="col">Material</th>
                    <th scope="col" className="num">E (GPa)</th>
                    <th scope="col" className="num">ρ (g/cm³)</th>
                    <th scope="col" className="num">E^½/ρ</th>
                    <th scope="col">Matric&apos;s reasoning</th>
                  </tr>
                </thead>
                <tbody>
                  {EXAMPLE_ROWS.map((row) => (
                    <tr key={row.material}>
                      <td>{row.material}</td>
                      <td className="num">{row.modulus}</td>
                      <td className="num">{row.density}</td>
                      <td className="num">{row.index}</td>
                      <td>{row.reasoning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">
              Illustrative output using typical property values. The index compares solid beams of free cross-section,
              so real tube geometry will shift the gaps. Confirm final values against supplier data.
            </p>
          </div>
        </section>

        <section id="features">
          <div className="wrap">
            <h2>Features</h2>
            <div className="features">
              {FEATURES.map((feature) => (
                <div key={feature.title}>
                  <h3>{feature.title}</h3>
                  <p>{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing">
          <div className="wrap">
            <h2>Pricing</h2>
            <div className="tiers">
              {PLANS.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  action={
                    plan.purchasable ? (
                      <Link className={plan.featured ? "btn block" : "btn ghost block"} href={`/signup?plan=${plan.id}`}>
                        {plan.cta}
                      </Link>
                    ) : (
                      <button className="btn ghost block" type="button" disabled>
                        {plan.cta}
                      </button>
                    )
                  }
                />
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
