import type { calculate } from "./calculator";
type Series = ReturnType<typeof calculate>;
export function plotGeometry(
  { groups, ticks }: Series,
  style: string,
  rate: boolean,
) {
  const values = groups
    .flatMap((g) => g.values)
    .filter((n) => n !== null) as number[];
  const stacked = style === "Stacked" && !rate;
  const bars = style !== "Lines",
    slot = 676 / ticks.length;
  if (stacked)
    for (const [i] of ticks.entries()) {
      const parts = groups.map((g) => g.values[i]);
      if (parts.every((v) => v !== null))
        values.push(parts.reduce((a, b) => a + b, 0));
    }
  const low = Math.min(0, ...values),
    hi = Math.max(1, ...values);
  const x = (i: number) =>
      bars
        ? 12 + (i + 0.5) * slot
        : ticks.length === 1
          ? 350
          : 12 + (i * 676) / (ticks.length - 1),
    y = (n: number) => 18 + (180 * (hi - n)) / (hi - low);

  return { hi, values, stacked, bars, slot, x, y };
}
export const colors = ["#1557d6", "#6848bc"];
export function CollectionPlot({
  data,
  geometry,
  index,
  move,
  inspect,
  fmt,
  label = "Collections over time. Exact amounts in the data table.",
}: {
  data: Series;
  geometry: ReturnType<typeof plotGeometry>;
  index: number;
  move?: (i: number) => void;
  inspect?: () => void;
  fmt: (n: number) => string;
  label?: string;
}) {
  const { groups, ticks } = data;
  const { stacked, bars, slot, x, y } = geometry;
  return (
    <svg
      viewBox="0 0 700 216"
      role="img"
      aria-label={label}
      onPointerMove={
        move &&
        ((e) => {
          const r = e.currentTarget.getBoundingClientRect();
          move(
            Math.max(
              0,
              Math.round(
                bars
                  ? (((e.clientX - r.left) / r.width) * 700 - 12) / slot - 0.5
                  : ((((e.clientX - r.left) / r.width) * 700 - 12) / 676) *
                      (ticks.length - 1),
              ),
            ),
          );
        })
      }
      onClick={inspect}
    >
      {[18, 63, 108, 153, 198].map((v) => (
        <path key={v} d={"M12 " + v + "H688"} stroke="#dde5e9" />
      ))}
      {bars
        ? groups.map((g, j) => (
            <g key={j} fill={colors[j]}>
              {g.values.map((v, i) => {
                if (
                  v === null ||
                  (stacked && groups.some((g) => g.values[i] === null))
                )
                  return null;
                const base =
                  stacked &&
                  j &&
                  Math.sign(v) === Math.sign(groups[0].values[i]!)
                    ? groups[0].values[i]!
                    : 0;
                const width = (slot * 0.78) / (stacked ? 1 : groups.length);
                return (
                  <rect
                    key={i}
                    x={x(i) - slot * 0.39 + (stacked ? 0 : j * width)}
                    width={width * 0.94}
                    y={Math.min(y(base), y(base + v))}
                    height={Math.abs(y(base) - y(base + v))}
                    opacity={index === i ? 1 : 0.8}
                  >
                    <title>{g.city + " · " + ticks[i] + " · " + fmt(v)}</title>
                  </rect>
                );
              })}
            </g>
          ))
        : groups.map((g, j) => (
            <g key={j} fill={colors[j]}>
              <path
                d={g.values
                  .map((v, i) =>
                    v === null
                      ? ""
                      : (g.values[i - 1] == null ? "M" : "L") +
                        x(i) +
                        " " +
                        y(v),
                  )
                  .join(" ")}
                fill="none"
                stroke={colors[j]}
                strokeWidth="3.2"
                strokeDasharray={j ? "9 5" : undefined}
                strokeLinejoin="round"
              />
              {g.values.map(
                (v, i) =>
                  v !== null &&
                  (ticks.length < 34 ||
                    index === i ||
                    g.values[i - 1] == null) && (
                    <circle
                      key={i}
                      cx={x(i)}
                      cy={y(v)}
                      r={i === index ? 6 : 3}
                    />
                  ),
              )}
            </g>
          ))}
      <path
        d={"M" + x(index) + " 6V208"}
        stroke="#617381"
        strokeDasharray="4 4"
      />
    </svg>
  );
}
