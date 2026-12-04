const STEP = 6;
const STRIPE = 2;

type HatchPatternProps = {
  id: string;
  /** Fill class of the stripes. */
  stripe: string;
  /** Fill class of the ground behind the stripes; without it the ground shows through. */
  ground?: string;
};

/** Diagonal stripes for an SVG `defs`: the mark that tells a pick, or space that can go, apart without color. */
function HatchPattern({ id, stripe, ground }: HatchPatternProps) {
  return (
    <pattern
      id={id}
      width={STEP}
      height={STEP}
      patternUnits="userSpaceOnUse"
      patternTransform="rotate(-45)"
    >
      {ground ? <rect width={STEP} height={STEP} className={ground} /> : null}
      <rect width={STRIPE} height={STEP} className={stripe} />
    </pattern>
  );
}

export { HatchPattern };
