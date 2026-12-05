import type * as React from "react";

type ChartPoint = {
  /** Identifies the point within one chart: its key, and what a selection reports. */
  id: string;
  /** What the value is for, e.g. "Dec 2024". */
  label: string;
  value: number;
  /** The value already formatted for people, e.g. "1,240 emails". */
  valueLabel: string;
};

type ChartTableProps = Omit<React.ComponentProps<"table">, "children"> & {
  rows: (Pick<ChartPoint, "id" | "label" | "valueLabel"> & {
    /** More words about the row, in a cell of its own. */
    note?: string | undefined;
  })[];
  /** What the chart shows, as a sentence. */
  children: React.ReactNode;
};

/**
 * The chart's data as a table that only assistive technology reads: the drawn chart is hidden from it. The box around it
 * is what is visually hidden, since a table never shrinks below its content and would widen the screen.
 */
function ChartTable({ rows, children, className, ...props }: ChartTableProps) {
  return (
    <div className="sr-only">
      <table data-slot="chart-table" className={className} {...props}>
        <caption>{children}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.label}</th>
              <td>{row.valueLabel}</td>
              {row.note ? <td>{row.note}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export { type ChartPoint, ChartTable };
