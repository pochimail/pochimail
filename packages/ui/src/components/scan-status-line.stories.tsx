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

const scanNow = <ScanStatusAction shortcut="⌘R">Scan now</ScanStatusAction>;
const pause = <ScanStatusAction>Pause</ScanStatusAction>;

const scanning = { status: "scanning", progress: 42, children: "Reading", action: pause } as const;
const paused = {
  status: "paused",
  children: "Paused",
  action: <ScanStatusAction>Resume</ScanStatusAction>,
} as const;

const meta = {
  title: "Components/ScanStatusLine",
  component: ScanStatusLine,
  args: { status: "idle", children: "Checked 4 min ago", action: scanNow, locale: "en" },
} satisfies Meta<typeof ScanStatusLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = { decorators: sidebar };
export const Scanning: Story = { decorators: sidebar, args: scanning };
export const ScanningUnknownTotal: Story = {
  decorators: sidebar,
  args: { status: "scanning", children: "Reading your email", action: pause },
};
export const Paused: Story = { decorators: sidebar, args: paused };
export const Done: Story = {
  decorators: sidebar,
  args: { status: "done", children: "Done · 4,800 emails" },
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
    action: <ScanStatusAction>Retry</ScanStatusAction>,
  },
};
export const VeryLongScan: Story = {
  decorators: sidebar,
  args: {
    ...scanning,
    progress: 3.4,
    children: "Reading 128,400 emails. This can take a few hours; you can keep using your Mac",
  },
};
export const LongFrench: Story = {
  decorators: [inSidebar, narrowDecorator],
  args: {
    status: "idle",
    children: "Dernière vérification il y a quatre minutes",
    action: <ScanStatusAction shortcut="⌘R">Analyser maintenant</ScanStatusAction>,
  },
};
export const IdleDark: Story = { decorators: sidebarDark };
export const ScanningDark: Story = { decorators: sidebarDark, args: scanning };
export const PausedDark: Story = { decorators: sidebarDark, args: paused };
