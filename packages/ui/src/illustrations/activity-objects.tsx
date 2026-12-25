import { Box, Envelope, Shadow, Stage, type StageProps } from "./objects";
import { lit, shade } from "./tones";

type ActivityObjectName = "archive" | "trash" | "unsubscribe";

const DRAWINGS: Record<ActivityObjectName, React.ReactNode> = {
  archive: (
    <>
      <Shadow x={54} y={72} w={38} h={4} />
      <Envelope x={30} y={18} w={30} h={22} r={-8} />
      <Envelope x={50} y={20} w={28} h={20} r={9} />
      <Box x={20} y={36} w={62} h={34} d={12} base="var(--kraft)" />
      <Box x={17} y={30} w={68} h={9} d={13} base="var(--kraft)" />
      <rect x="38" y="48" width="26" height="12" rx="1.5" fill="var(--paper)" />
      <path d="M42,54 h18" stroke="var(--paper-shade)" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  trash: (
    <>
      <Shadow x={52} y={73} w={30} h={4} />
      <Envelope x={36} y={12} w={30} h={22} r={16} />
      <path d="M28,30 h48 l-6,42 h-36z" fill="var(--metal)" />
      <path d="M64,30 h12 l-6,42 h-9z" fill="var(--metal-shade)" />
      <path
        d="M39,37 l3,28 M52,37 v28 M63,37 l-2,28"
        stroke="var(--metal-lit)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="25" y="26" width="54" height="7" rx="3.5" fill="var(--metal-lit)" />
    </>
  ),
  unsubscribe: (
    <>
      <Shadow x={52} y={73} w={36} h={4} />
      <Box x={20} y={14} w={58} h={58} d={9} base="var(--u-accent)" />
      <rect x="24" y="33" width="50" height="16" rx="3" fill="var(--metal-lit)" />
      <rect x="28" y="39" width="42" height="4" rx="2" fill={shade("var(--metal-shade)")} />
      <g transform="rotate(-20 49 41)">
        <rect x="34" y="37" width="30" height="9" fill="var(--kraft)" />
        <path d="M34,37 h30" stroke={lit("var(--kraft)")} strokeWidth="2" />
      </g>
    </>
  ),
};

type ActivityObjectProps = Omit<StageProps, "u" | "viewBox" | "children"> & {
  name: ActivityObjectName;
  stray?: boolean;
};

/** `stray` leaves one envelope outside: not everything went in. */
function ActivityObject({ name, stray = false, ...props }: ActivityObjectProps) {
  return (
    <Stage data-slot="activity-object" u="activity" viewBox="0 0 104 80" {...props}>
      {DRAWINGS[name]}
      {stray ? <Envelope x={76} y={58} w={26} h={17} r={14} /> : null}
    </Stage>
  );
}

export { ActivityObject, type ActivityObjectName, type ActivityObjectProps };
