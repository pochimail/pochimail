import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";
import { Parcel, Tag, Thread } from "./linked-objects";
import {
  Box,
  Bundle,
  Envelope,
  Folder,
  Ledger,
  Letter,
  Mat,
  Plane,
  Postmark,
  Stage,
  type StageProps,
  Tray,
} from "./objects";
import {
  Cabinet,
  Door,
  Floor,
  InkPad,
  Key,
  Lamp,
  Mailbox,
  Pigeonholes,
  Plant,
  Sack,
  Scale,
  StampTool,
  Star,
  Walk,
  WindowLight,
} from "./objects-room";
import type { Universe } from "./tones";

type SceneProps = Omit<StageProps, "u" | "viewBox" | "children">;

type StageSceneProps = SceneProps &
  Pick<StageProps, "u"> & { light?: React.ReactNode; children: React.ReactNode };

function Scene({ light, children, className, ...props }: StageSceneProps) {
  return (
    <Stage
      data-slot="scene"
      viewBox="0 0 540 196"
      className={cn("w-full overflow-hidden", className)}
      {...props}
    >
      {light}
      <Floor />
      {children}
    </Stage>
  );
}

function Far({ children }: { children: React.ReactNode }) {
  return <g data-far="">{children}</g>;
}

function OverviewScene(props: SceneProps) {
  return (
    <Scene u="overview" light={<WindowLight x={150} y={0} w={120} h={176} skew={80} />} {...props}>
      <Door x={380} y={182} w={116} h={176} />
      <Mat x={330} y={190} w={150} />
      <g>
        <Envelope x={420} y={152} w={50} h={32} r={14} />
      </g>
      <Envelope x={356} y={176} w={54} h={34} r={-8} />
      <Envelope x={388} y={184} w={50} h={32} r={6} stamp={false} />
      <Far>
        <Plant x={240} y={182} />
        <Tray x={140} y={182} w={76} letters={2} />
      </Far>
    </Scene>
  );
}

function CleanupScene(props: SceneProps) {
  return (
    <Scene u="cleanup" light={<WindowLight x={100} y={0} w={110} h={176} skew={70} />} {...props}>
      <Pigeonholes x={330} y={182} cols={5} rows={4} cell={32} />
      <Far>
        <Sack x={240} y={186} s={0.9} />
        <Bundle x={140} y={184} n={4} w={62} />
      </Far>
      <Bundle x={290} y={186} n={3} w={52} />
    </Scene>
  );
}

function DocumentsScene(props: SceneProps) {
  return (
    <Scene u="documents" light={<WindowLight x={130} y={0} w={110} h={176} skew={70} />} {...props}>
      <Cabinet x={420} y={184} w={76} h={140} />
      <Folder x={330} y={186} w={74} h={54} />
      <Far>
        <Folder x={250} y={186} w={66} h={46} base="var(--u-accent)" />
        <Letter x={190} y={132} w={40} h={50} r={-6} />
        <Tray x={120} y={184} w={70} letters={3} />
      </Far>
    </Scene>
  );
}

function ActivityScene(props: SceneProps) {
  return (
    <Scene u="activity" light={<WindowLight x={120} y={0} w={110} h={176} skew={70} />} {...props}>
      <Ledger x={330} y={184} w={150} />
      <StampTool x={440} y={132} s={0.95} />
      <Far>
        <InkPad x={250} y={186} />
        <Postmark x={200} y={70} />
        <Envelope x={140} y={150} w={58} h={36} r={-6} />
      </Far>
    </Scene>
  );
}

function SetupScene(props: SceneProps) {
  return (
    <Scene u="setup" light={<WindowLight x={130} y={0} w={120} h={176} skew={70} />} {...props}>
      <Mailbox x={410} y={186} s={1.05} />
      <Walk x={300} y={196} w={120} />
      <Far>
        <Plant x={330} y={184} />
        <Key x={250} y={166} s={0.9} />
        <Plane x={150} y={60} s={1.2} r={-16} />
      </Far>
    </Scene>
  );
}

function SettingsScene(props: SceneProps) {
  return (
    <Scene u="settings" light={<WindowLight x={120} y={0} w={100} h={176} skew={70} />} {...props}>
      <Lamp x={420} y={186} s={1.1} />
      <Scale x={330} y={186} />
      <Far>
        <Bundle x={240} y={186} n={2} w={54} />
        <Tray x={140} y={186} w={72} letters={1} />
      </Far>
    </Scene>
  );
}

const HOOKS = [334, 378, 422, 466, 500];

function LinkedScene(props: SceneProps) {
  return (
    <Scene u="linked" light={<WindowLight x={130} y={0} w={120} h={176} skew={76} />} {...props}>
      <Box x={316} y={44} w={196} h={16} d={8} base="var(--kraft)" />
      {HOOKS.map((x) => (
        <circle key={x} cx={x} cy={61} r={4} fill="var(--metal-shade)" />
      ))}
      <Thread d="M334,62 v14 M378,62 v24 M422,62 v10 M466,62 v30 M500,62 v16" />
      <Key x={334} y={82} s={1.15} r={90} />
      <Tag x={367} y={96} r={-5} />
      <Key x={422} y={78} s={1.15} r={90} />
      <Tag x={455} y={102} r={6} />
      <Key x={500} y={84} r={90} />
      <Thread d="M334,136 C320,156 310,160 296,164 M422,132 C402,170 346,182 300,170" />
      <Envelope x={248} y={146} w={62} h={40} r={-5} />
      <Parcel x={432} y={186} w={66} />
      <Far>
        <Plant x={206} y={184} />
        <Bundle x={122} y={186} n={3} w={56} />
      </Far>
    </Scene>
  );
}

const STARS = Array.from({ length: 26 }, (_, i) => ({
  x: 13 + ((i * 97) % 520),
  y: 12 + ((i * 53) % 120),
  r: i % 4 ? 1.2 : 2,
}));

function NightScene(props: SceneProps) {
  return (
    <Scene u="night" {...props}>
      {STARS.map((star) => (
        <Star key={`${star.x}-${star.y}`} {...star} />
      ))}
      <Plane x={120} y={70} s={1.1} r={-14} />
      <Plane x={300} y={40} s={0.8} r={-8} />
      <Lamp x={420} y={186} s={1.1} />
      <Mailbox x={330} y={186} s={0.9} />
    </Scene>
  );
}

type TileUniverse = Extract<Universe, "overview" | "cleanup" | "documents" | "linked">;

function Tile({
  u,
  children,
  ...props
}: SceneProps & Pick<StageProps, "u"> & { children: React.ReactNode }) {
  return (
    <Stage
      data-slot="tile-scene"
      u={u}
      viewBox="0 0 200 196"
      preserveAspectRatio="xMidYMax meet"
      {...props}
    >
      <rect x="-600" y="176" width="1400" height="40" fill="var(--u-far)" />
      {children}
    </Stage>
  );
}

const TILE_SCENES: Record<TileUniverse, (props: SceneProps) => React.ReactNode> = {
  overview: (props) => (
    <Tile u="overview" {...props}>
      <Door x={52} y={182} w={96} h={150} />
      <Mat x={24} y={192} w={140} />
      <Envelope x={104} y={150} w={52} h={32} r={12} />
      <Envelope x={38} y={158} w={54} h={34} r={-8} />
      <Envelope x={78} y={162} w={50} h={30} r={5} stamp={false} />
    </Tile>
  ),
  cleanup: (props) => (
    <Tile u="cleanup" {...props}>
      <Pigeonholes x={70} y={182} cols={4} rows={4} cell={28} />
      <Sack x={14} y={186} s={0.85} />
      <Bundle x={52} y={188} n={3} w={44} />
    </Tile>
  ),
  documents: (props) => (
    <Tile u="documents" {...props}>
      <Cabinet x={112} y={184} w={66} h={138} />
      <Folder x={22} y={186} w={72} h={54} />
      <Folder x={64} y={192} w={52} h={36} base="var(--u-accent)" />
    </Tile>
  ),
  linked: (props) => (
    <Tile u="linked" {...props}>
      <Box x={34} y={60} w={132} h={14} d={8} base="var(--kraft)" />
      <Thread d="M64,74 v18 M136,74 v26" />
      <Key x={64} y={92} s={1.15} r={90} />
      <Tag x={125} y={110} r={6} />
      <Parcel x={58} y={188} w={66} />
    </Tile>
  ),
};

const SCENES: Record<Universe, (props: SceneProps) => React.ReactNode> = {
  overview: OverviewScene,
  cleanup: CleanupScene,
  documents: DocumentsScene,
  activity: ActivityScene,
  linked: LinkedScene,
  setup: SetupScene,
  settings: SettingsScene,
  night: NightScene,
};

export { SCENES, type SceneProps, TILE_SCENES };
