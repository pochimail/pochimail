const STEP = 6;
const STRIPE = 2;

type HatchPatternProps = {
  id: string;
  /** Fill class of the stripes. */
  stripe: string;
  /** Fill class of the ground behind the stripes; without it the ground shows through. */
  ground?: string;
  /** Turn of the stripes in degrees: -45 is the diagonal hatch, 0 vertical, 90 horizontal. */
  angle?: number;
};

/** Stripes for an SVG `defs`: the mark that tells a pick, or an act, apart without color. */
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
