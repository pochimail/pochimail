export type PlotPoint = { x: number; y: number };

/** Points of a series on a width by height plot: first value at the left edge, last at the right, zero at the bottom. `inset` keeps the stroke inside the plot. */
export function plotPoints(
  values: number[],
  width: number,
  height: number,
  inset: number,
): PlotPoint[] {
  const max = Math.max(...values, 1);
  const steps = Math.max(values.length - 1, 1);
  return values.map((value, index) => ({
    x: (index / steps) * width,
    y: height - inset - (value / max) * (height - 2 * inset),
  }));
}

export function linePath(points: PlotPoint[]): string {
  return points
    .map((p, index) => `${index === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
}

/** The area under the line, down to the bottom edge. */
export function areaPath(points: PlotPoint[], width: number, height: number): string {
  return `${linePath(points)} L${width} ${height} L0 ${height} Z`;
}
