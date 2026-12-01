import type { Plan } from "@/lib/plans";

export function PlanCard({ plan, action }: { plan: Plan; action?: React.ReactNode }) {
  return (
    <div className={plan.featured ? "tier featured" : "tier"}>
      <h3>{plan.name}</h3>
      <p className="for">{plan.audience}</p>
      <p className="price">
        ${plan.price} <small>{plan.period}</small>
      </p>
      <ul>
        {plan.features.map((feature) => (
          <li key={feature.text} className={feature.available === false ? "unavailable" : undefined}>
            {feature.text}
            {feature.available === false && <span className="soon">Not available yet</span>}
          </li>
        ))}
      </ul>
      {action}
    </div>
  );
}
