import type { Usage } from "@/lib/selections";

export function UsageMeter({ usage }: { usage: Usage }) {
  const share = Math.min(1, usage.month / Math.max(1, usage.monthlyLimit));
  return (
    <div className="usage">
      <div className="usage-row">
        <span>Analyses this month</span>
        <span className="mono">
          {usage.month} of {usage.monthlyLimit}
        </span>
      </div>
      <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={usage.monthlyLimit} aria-valuenow={usage.month}>
        <span style={{ width: `${share * 100}%` }} />
      </div>
      {usage.dailyLimit !== undefined && (
        <p className="hint">
          Shared demo account: {usage.today} of {usage.dailyLimit} analyses used today (resets at midnight UTC).
        </p>
      )}
    </div>
  );
}
