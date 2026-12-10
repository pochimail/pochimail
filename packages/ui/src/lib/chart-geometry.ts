export type PlotPoint = { x: number; y: number };

export function plotPoints(
  values: number[],
  width: number,
  height: number,
  inset: number,
): PlotPoint[] {
  const clean = values.map((value) => (Number.isFinite(value) ? Math.max(0, value) : 0));
  const max = Math.max(...clean, 1);
  const steps = Math.max(clean.length - 1, 1);
  return clean.map((value, index) => ({
    x: clean.length === 1 ? width : (index / steps) * width,
    y: height - inset - (value / max) * (height - 2 * inset),
  }));
}

export function linePath(points: PlotPoint[]): string {
  return points
    .map((p, index) => `${index === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
}

export function areaPath(points: PlotPoint[], width: number, height: number): string {
  return `${linePath(points)} L${width} ${height} L0 ${height} Z`;
}
