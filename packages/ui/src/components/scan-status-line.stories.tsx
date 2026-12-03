import { ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PauseIcon, RefreshCwIcon } from "lucide-react";
import { darkDecorator } from "./story-utils";

const sidebar: NonNullable<Meta["decorators"]> = [
  (Story) => (
    <div className="w-58 bg-sidebar p-2">
      <Story />
    </div>
  ),
];

const iconButton = (label: string, icon: React.ReactNode) => (
  <button
    type="button"
    aria-label={label}
    className="inline-grid size-8 place-items-center rounded-control text-muted-foreground hover:bg-accent"
  >
    {icon}
  </button>
);

const scanning = {
  status: "scanning",
  progress: 42,
  children: "Reading · 42%",
  action: iconButton("Pause", <PauseIcon className="size-3.5" />),
} as const;
const offline = { status: "offline", children: "Offline. I'll check when you're back" } as const;

const meta = {
  title: "Components/ScanStatusLine",
  component: ScanStatusLine,
  decorators: sidebar,
  args: {
    status: "idle",
    children: "Checked 4 min ago",
    action: iconButton("Check now", <RefreshCwIcon className="size-4" />),
  },
} satisfies Meta<typeof ScanStatusLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};
export const Scanning: Story = { args: scanning };
export const ScanningWithoutTotal: Story = {
  args: { status: "scanning", children: "Reading your email" },
};
export const Done: Story = { args: { status: "done", children: "Done · 4,800 emails" } };
export const Offline: Story = { args: offline };
export const Failed: Story = {
  args: { status: "error", children: "I couldn't finish reading" },
};
export const ScanningDark: Story = {
  decorators: [darkDecorator, ...sidebar],
  args: scanning,
};
export const OfflineDark: Story = { decorators: [darkDecorator, ...sidebar], args: offline };
