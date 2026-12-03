import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type ChartPoint = {
  /** What the value is for, e.g. "Dec 2024". Unique within one chart. */
  label: string;
  value: number;
  /** The value already formatted for people, e.g. "1,240 emails". */
  valueLabel: string;
};

type ChartTableProps = Omit<React.ComponentProps<"table">, "children"> & {
  rows: Pick<ChartPoint, "label" | "valueLabel">[];
  /** What the chart shows, as a sentence. */
  children: React.ReactNode;
};

/** The chart's data as a table that only assistive technology reads: the drawn chart is hidden from it. */
function ChartTable({ rows, children, className, ...props }: ChartTableProps) {
  return (
    <table data-slot="chart-table" className={cn("sr-only", className)} {...props}>
      <caption>{children}</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td>{row.valueLabel}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export { type ChartPoint, ChartTable };
