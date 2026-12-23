import type * as React from "react";

type ChartPoint = {
  id: string;
  label: string;
  value: number;
  valueLabel: string;
};

type ChartTableProps = Omit<React.ComponentProps<"table">, "children"> & {
  rows: (Pick<ChartPoint, "id" | "label" | "valueLabel"> & {
    note?: string | undefined;
  })[];
  children: React.ReactNode;
};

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
