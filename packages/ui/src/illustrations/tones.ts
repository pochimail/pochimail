type Universe =
  | "overview"
  | "cleanup"
  | "documents"
  | "activity"
  | "linked"
  | "setup"
  | "settings"
  | "night";

const lit = (base: string) => `color-mix(in oklab, ${base} 76%, var(--paper-lit))`;
const shade = (base: string) => `color-mix(in oklab, ${base} 80%, var(--shade-ink))`;

const obliqueFaces = (x: number, y: number, w: number, h: number, depth: number) => {
  const dx = depth * 0.7;
  const dy = depth * 0.5;
  return {
    top: `M${x},${y} l${dx},${-dy} h${w} l${-dx},${dy}z`,
    right: `M${x + w},${y} l${dx},${-dy} v${h} l${-dx},${dy}z`,
  };
};

const contact = { fill: "var(--shadow-ink)", blur: 3 } as const;

export { contact, lit, obliqueFaces, shade, type Universe };
