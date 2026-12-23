import { Icon } from "@pochimail/ui/components/icon";
import { ScanProgress, ScanProgressPaused } from "@pochimail/ui/components/scan-progress";
import { ScanStatusAction, ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { darkDecorator, narrowDecorator } from "./story-utils";

const inSidebar: Decorator = (Story) => (
  <div className="w-58 bg-sidebar p-2">
    <Story />
  </div>
);
const sidebar = [inSidebar];
const sidebarDark = [inSidebar, darkDecorator];

const block = (words: string) => (
  <ScanStatusAction variant="secondary" shortcut="⌘R" className="w-full">
    <Icon name="refresh" />
    {words}
  </ScanStatusAction>
);
const pause = (
  <ScanStatusAction aria-label="Pause">
    <Icon name="pause" />
  </ScanStatusAction>
);

const scanning = {
  status: "scanning",
  count: "2,016 of 4,800",
  children: "Reading",
  action: pause,
  progress: <ScanProgress value={42}>Reading</ScanProgress>,
} as const;
const paused = {
  status: "paused",
  count: "2,016 of 4,800",
  children: "Paused",
  action: (
    <ScanStatusAction aria-label="Resume">
      <Icon name="play" />
    </ScanStatusAction>
  ),
  progress: <ScanProgressPaused value={42}>Paused</ScanProgressPaused>,
} as const;

const meta = {
  title: "Components/ScanStatusLine",
  component: ScanStatusLine,
  args: { status: "idle", children: "Checked 4 min ago", action: block("Check now") },
} satisfies Meta<typeof ScanStatusLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { decorators: sidebar };
export const Scanning: Story = { decorators: sidebar, args: scanning };
export const ScanningUnknownTotal: Story = {
  decorators: sidebar,
  args: {
    status: "scanning",
    count: "2,016",
    children: "Reading",
    action: pause,
    progress: <ScanProgress>Reading</ScanProgress>,
  },
};
export const Paused: Story = { decorators: sidebar, args: paused };
export const Done: Story = {
  decorators: sidebar,
  args: { status: "done", children: "Done · 4,800 emails", action: block("Check again") },
};
export const Offline: Story = {
  decorators: sidebar,
  args: { status: "offline", children: "Offline. I'll check when you're back", action: null },
};
export const Failed: Story = {
  decorators: sidebar,
  args: {
    status: "error",
    children: "I couldn't finish reading",
    action: block("Retry"),
  },
};
export const VeryLongScan: Story = {
  decorators: sidebar,
  args: {
    ...scanning,
    count: "3,852 of 128,400",
    progress: <ScanProgress value={3}>Reading</ScanProgress>,
  },
};
export const LongFrench: Story = {
  decorators: [inSidebar, narrowDecorator],
  args: {
    status: "idle",
    children: "Dernière vérification il y a quatre minutes",
    action: block("Vérifier à nouveau"),
  },
};
export const IdleDark: Story = { decorators: sidebarDark };
export const ScanningDark: Story = { decorators: sidebarDark, args: scanning };
export const PausedDark: Story = { decorators: sidebarDark, args: paused };
