const STEP = 6;
const STRIPE = 2;

type HatchPatternProps = {
  id: string;
  stripe: string;
  ground?: string;
  angle?: number;
};

function HatchPattern({ id, stripe, ground, angle = -45 }: HatchPatternProps) {
  return (
    <pattern
      id={id}
      width={STEP}
      height={STEP}
      patternUnits="userSpaceOnUse"
      patternTransform={`rotate(${angle})`}
    >
      {ground ? <rect width={STEP} height={STEP} className={ground} /> : null}
      <rect width={STRIPE} height={STEP} className={stripe} />
    </pattern>
  );
}

export { HatchPattern };
