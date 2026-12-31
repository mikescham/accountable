import { FunnelStage, label, money } from "../api";

export function Funnel({ stages }: { stages: FunnelStage[] }) {
  const maximum = Math.max(1, ...stages.map((stage) => stage.value_cents));
  const heights = stages.map(
    (stage) => 28 + (stage.value_cents / maximum) * 68,
  );
  const colors = [
    "var(--primary)",
    "var(--marigold)",
    "var(--coral)",
    "var(--info)",
  ];
  return (
    <div className="flow-funnel">
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        {stages.map((stage, i) => {
          const start = heights[i];
          const end = heights[i + 1] ?? start;
          const x = i * 100;
          return (
            <path
              key={stage.stage}
              fill={colors[i]}
              d={`M ${x} ${(100 - start) / 2} C ${x + 50} ${(100 - start) / 2}, ${x + 50} ${(100 - end) / 2}, ${x + 98} ${(100 - end) / 2} L ${x + 98} ${(100 + end) / 2} C ${x + 50} ${(100 + end) / 2}, ${x + 50} ${(100 + start) / 2}, ${x} ${(100 + start) / 2} Z`}
            />
          );
        })}
      </svg>
      <div className="funnel-legend">
        {stages.map((stage, i) => (
          <div key={stage.stage}>
            <span>
              <i style={{ background: colors[i] }} />
              {label(stage.stage)}
            </span>
            <strong>{money(stage.value_cents)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
