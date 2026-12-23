import { useCountUp } from "@pochimail/ui/hooks/use-count-up";

function CountUp({ value, format }: { value: number; format?: (n: number) => string }) {
  const shown = useCountUp(value);
  const text = (n: number) => (format ? format(n) : String(n));
  return (
    <span data-slot="count-up" className="inline-grid justify-items-start tabular-nums">
      <span className="col-start-1 row-start-1 opacity-0">{text(value)}</span>
      <span aria-hidden="true" className="col-start-1 row-start-1">
        {text(shown)}
      </span>
    </span>
  );
}

export { CountUp };
